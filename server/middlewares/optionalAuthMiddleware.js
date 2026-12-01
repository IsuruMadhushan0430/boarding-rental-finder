const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isTokenVersionCurrent } = require("../utils/tokenVersion");

const optionalAuth = async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization) return next();

  if (!authorization.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Invalid authorization header." });
  }

  try {
    const token = authorization.slice(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");

    if (!user || !user.isActive) {
      return res.status(401).json({
        message: "User not found or account inactive.",
      });
    }
    if (!isTokenVersionCurrent(decoded, user)) {
      return res.status(401).json({
        message: "Session expired. Please login again.",
      });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

module.exports = { optionalAuth };
