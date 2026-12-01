
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { recordAuditEvent } = require("../services/auditLogService");

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign(
    { id },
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
    const token = generateToken(user._id);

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
    const token = generateToken(user._id);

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

module.exports = {
  registerUser,
  loginUser,
};
