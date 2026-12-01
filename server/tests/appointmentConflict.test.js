const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  getAppointmentConfig,
  getSlotStarts,
  isSlotAligned,
} = require("../services/appointmentConflictService");

test("appointments reserve duration and buffer in 15-minute slots", () => {
  const requestedTime = new Date("2026-05-10T10:00:00+05:30");
  const slots = getSlotStarts(requestedTime);

  assert.equal(slots.length, 8);
  assert.equal(slots[0].toISOString(), "2026-05-10T04:00:00.000Z");
  assert.equal(slots.at(-1).toISOString(), "2026-05-10T05:45:00.000Z");
});

test("slot reservations block overlapping viewings but allow separated times", () => {
  const requested = getSlotStarts(new Date("2026-05-10T10:00:00+05:30"));
  const overlapping = getSlotStarts(new Date("2026-05-10T11:30:00+05:30"));
  const separated = getSlotStarts(new Date("2026-05-10T12:00:00+05:30"));
  const requestedTimes = new Set(requested.map((slot) => slot.getTime()));

  assert.equal(
    overlapping.some((slot) => requestedTimes.has(slot.getTime())),
    true
  );
  assert.equal(
    separated.some((slot) => requestedTimes.has(slot.getTime())),
    false
  );
});

test("appointment times and configured durations require 15-minute alignment", () => {
  assert.equal(isSlotAligned(new Date("2026-05-10T10:15:00+05:30")), true);
  assert.equal(isSlotAligned(new Date("2026-05-10T10:10:00+05:30")), false);

  const previousDuration = process.env.APPOINTMENT_DURATION_MINUTES;
  process.env.APPOINTMENT_DURATION_MINUTES = "50";
  try {
    assert.throws(
      () => getAppointmentConfig(),
      /valid 15-minute increments/
    );
  } finally {
    if (previousDuration === undefined) {
      delete process.env.APPOINTMENT_DURATION_MINUTES;
    } else {
      process.env.APPOINTMENT_DURATION_MINUTES = previousDuration;
    }
  }
});
