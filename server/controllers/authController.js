
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const {
  createPasswordResetToken,
  hashPasswordResetToken,
} = require("../services/passwordResetToken");
const { sendPasswordResetEmail } = require("../services/emailService");
const { disconnectUserSockets } = require("../realtime/socketServer");
const { recordAuditEvent } = require("../services/auditLogService");

const passwordResetRequestMessage =
  "If an account exists for that email, reset instructions will be sent if email delivery is available. If you don't receive an email, please try again later.";

// Generate JWT Token
const generateToken = (id, tokenVersion = 0) => {
  return jwt.sign(
    { id, tokenVersion },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// REGISTER USER
const registerUser = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    // Check required fields
    if (!name || !email || !phone || !password || !role) {
      return res.status(400).json({
        message: "Please fill all required fields",
      });
    }

    // Validate role
    if (!["landlord", "seeker"].includes(role)) {
      return res.status(400).json({
        message: "Invalid registration role",
      });
    }

    // Check existing user
    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role,
    });

    await recordAuditEvent({
      actor: user._id,
      actorRole: user.role,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user._id,
      description: "A new account was registered.",
      metadata: { role: user.role },
    });

    // Generate token
    const token = generateToken(user._id, user.authTokenVersion);

    res.status(201).json({
      message: "Registration successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        landlordVerificationStatus: user.landlordVerificationStatus,
      },
    });

  } catch (error) {
    res.status(500).json({
      message: "Registration failed",
      error: error.message,
    });
  }
};

const loginUser = async (req, res) => {
  try {
    const email = req.body?.email?.toString().toLowerCase().trim();
    const password = req.body?.password?.toString();

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({
      email,
    });

    if (!user) {
      await recordAuditEvent({
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        description: "A login attempt failed.",
      });
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    // Check account status
    if (!user.isActive) {
      await recordAuditEvent({
        actor: user._id,
        actorRole: user.role,
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: user._id,
        description: "A login attempt failed for an inactive account.",
      });
      return res.status(403).json({
        message: "Your account has been suspended",
      });
    }

    // Compare passwords
    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      await recordAuditEvent({
        actor: user._id,
        actorRole: user.role,
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: user._id,
        description: "A login attempt failed.",
      });
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    // Generate token
    const token = generateToken(user._id, user.authTokenVersion);

    await recordAuditEvent({
      actor: user._id,
      actorRole: user.role,
      action: "AUTH_LOGIN_SUCCESS",
      entityType: "User",
      entityId: user._id,
      description: "A user logged in successfully.",
    });

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        landlordVerificationStatus: user.landlordVerificationStatus,
      },
    });

  } catch (error) {
    res.status(500).json({
      message: "Login failed",
      error: error.message,
    });
  }
};

const requestPasswordReset = async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.toLowerCase().trim()
        : "";
    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }

    const user = await User.findOne({ email }).select("_id email");
    if (user) {
      const { token, tokenHash, expiresAt } = createPasswordResetToken();
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            passwordResetTokenHash: tokenHash,
            passwordResetExpiresAt: expiresAt,
          },
        }
      );

      try {
        await sendPasswordResetEmail({ email: user.email, token });
      } catch (error) {
        console.error("Password reset email delivery failed:", error.message);
        try {
          await User.updateOne(
            { _id: user._id, passwordResetTokenHash: tokenHash },
            { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } }
          );
        } catch (cleanupError) {
          console.error(
            "Failed to clear undelivered password reset token:",
            cleanupError.message
          );
        }
      }

      await recordAuditEvent({
        actor: user._id,
        action: "AUTH_PASSWORD_RESET_REQUESTED",
        entityType: "User",
        entityId: user._id,
        description: "A password reset was requested.",
      });
    }

    return res.status(200).json({ message: passwordResetRequestMessage });
  } catch (error) {
    console.error("Password reset request failed:", error.message);
    return res.status(200).json({ message: passwordResetRequestMessage });
  }
};

const resetPassword = async (req, res) => {
  try {
    const token = req.body?.token;
    const password = req.body?.password;

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ message: "This password reset link is invalid or expired." });
    }
    if (
      typeof password !== "string" ||
      password.length < 6 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Password must be at least 6 characters and no more than 72 bytes.",
      });
    }

    const tokenHash = hashPasswordResetToken(token);
    const now = new Date();
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: now },
    });

    if (!user) {
      return res.status(400).json({ message: "This password reset link is invalid or expired." });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      },
      {
        $set: { password: hashedPassword },
        $unset: {
          passwordResetTokenHash: 1,
          passwordResetExpiresAt: 1,
        },
        $inc: { authTokenVersion: 1 },
      },
      { new: true, runValidators: true }
    ).select("_id role");

    if (!updatedUser) {
      return res.status(400).json({ message: "This password reset link is invalid or expired." });
    }

    await recordAuditEvent({
      actor: updatedUser._id,
      actorRole: updatedUser.role,
      action: "AUTH_PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: updatedUser._id,
      description: "A user reset their password.",
    });
    disconnectUserSockets(updatedUser._id);

    return res.status(200).json({ message: "Password reset successful. You can now sign in." });
  } catch (error) {
    console.error("Password reset failed:", error.message);
    return res.status(500).json({ message: "Unable to reset password." });
  }
};

module.exports = {
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword,
};
