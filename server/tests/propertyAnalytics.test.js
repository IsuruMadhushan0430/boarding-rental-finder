const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseAnalyticsPeriod,
} = require("../services/analyticsService");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");
const {
  createVisitorKey,
  getDedupeBucket,
  isWithinUniqueViewWindow,
  VIEW_DEDUPE_WINDOW_MS,
} = require("../utils/propertyViewTracking");

test("analytics period parsing supports defaults and bounded date ranges", () => {
  const defaultRange = parseAnalyticsPeriod();
  assert.equal(defaultRange.period, "30d");
  assert.ok(defaultRange.startAt instanceof Date);

  const allRange = parseAnalyticsPeriod("all");
  assert.equal(allRange.startAt, null);
  assert.throws(
    () => parseAnalyticsPeriod("365d"),
    (error) => error.statusCode === 400
  );
});

test("public availability expiry criteria compose with text-search alternatives", () => {
  const filter = buildAvailablePropertyFilter({
    $or: [{ title: /annex/i }, { description: /annex/i }],
  });

  assert.equal(filter.status, "Approved");
  assert.equal(filter.isAvailable, true);
  assert.equal(filter.$or.length, 2);
  assert.ok(filter.$and.some((clause) =>
    clause.$or?.some((option) => Object.hasOwn(option, "expiresAt"))
  ));
});

test("a repeat view is not unique inside 30 minutes and becomes unique afterwards", () => {
  const now = new Date("2026-03-20T10:30:00Z");
  assert.equal(
    isWithinUniqueViewWindow(new Date(now.getTime() - VIEW_DEDUPE_WINDOW_MS + 1), now),
    true
  );
  assert.equal(
    isWithinUniqueViewWindow(new Date(now.getTime() - VIEW_DEDUPE_WINDOW_MS), now),
    false
  );
  assert.equal(
    getDedupeBucket(new Date(60_000 * 60)),
    Math.floor((60_000 * 60) / VIEW_DEDUPE_WINDOW_MS)
  );
});

test("visitor keys are stable hashes rather than stored visitor identifiers", () => {
  const first = createVisitorKey(null, "anonymous-session-key-123");
  assert.equal(first, createVisitorKey(null, "anonymous-session-key-123"));
  assert.notEqual(first, createVisitorKey(null, "different-session-key-456"));
  assert.match(first, /^[a-f\d]{64}$/);
  assert.equal(first.includes("anonymous-session-key-123"), false);
});
