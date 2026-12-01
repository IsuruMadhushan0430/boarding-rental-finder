const crypto = require("crypto");

const VIEW_DEDUPE_WINDOW_MS = 30 * 60 * 1000;

const createVisitorKey = (userId, visitorId) =>
  crypto
    .createHash("sha256")
    .update(userId ? `user:${userId}` : `visitor:${visitorId}`)
    .digest("hex");

const getDedupeBucket = (date) =>
  Math.floor(date.getTime() / VIEW_DEDUPE_WINDOW_MS);

const isWithinUniqueViewWindow = (viewedAt, now) =>
  Boolean(viewedAt) &&
  now.getTime() - new Date(viewedAt).getTime() < VIEW_DEDUPE_WINDOW_MS;

module.exports = {
  VIEW_DEDUPE_WINDOW_MS,
  createVisitorKey,
  getDedupeBucket,
  isWithinUniqueViewWindow,
};
