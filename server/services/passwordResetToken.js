const crypto = require("node:crypto");

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

const hashPasswordResetToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const createPasswordResetToken = (now = Date.now()) => {
  const token = crypto.randomBytes(32).toString("hex");
  return {
    token,
    tokenHash: hashPasswordResetToken(token),
    expiresAt: new Date(now + PASSWORD_RESET_TTL_MS),
  };
};

module.exports = {
  PASSWORD_RESET_TTL_MS,
  createPasswordResetToken,
  hashPasswordResetToken,
};
