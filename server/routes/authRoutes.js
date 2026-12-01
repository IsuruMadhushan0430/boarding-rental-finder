const express = require("express");

const router = express.Router();

const {
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword,
} = require("../controllers/authController");

const { protect } = require("../middlewares/authMiddleware");
const { rateLimit } = require("express-rate-limit");

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many password reset attempts. Try again later." },
});

// Registration
router.post("/register", registerUser);

// Login
router.post("/login", loginUser);

// Password recovery
router.post("/forgot-password", passwordResetLimiter, requestPasswordReset);
router.post("/reset-password", passwordResetLimiter, resetPassword);

// Get current logged-in user
router.get("/me", protect, (req, res) => {
  res.status(200).json({
    user: req.user,
  });
});

module.exports = router;