const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  PASSWORD_RESET_TTL_MS,
  createPasswordResetToken,
  hashPasswordResetToken,
} = require("../services/passwordResetToken");

test("password reset tokens are random, hashed for storage, and expire after one hour", () => {
  const now = 1_800_000_000_000;
  const reset = createPasswordResetToken(now);

  assert.match(reset.token, /^[a-f0-9]{64}$/);
  assert.notEqual(reset.token, reset.tokenHash);
  assert.equal(hashPasswordResetToken(reset.token), reset.tokenHash);
  assert.equal(reset.expiresAt.getTime(), now + PASSWORD_RESET_TTL_MS);
});

test("password reset token generation produces distinct secrets", () => {
  const first = createPasswordResetToken();
  const second = createPasswordResetToken();

  assert.notEqual(first.token, second.token);
  assert.notEqual(first.tokenHash, second.tokenHash);
});
