const AppointmentSlot = require("../models/AppointmentSlot");
const Appointment = require("../models/Appointment");

const SLOT_INTERVAL_MINUTES = 15;
const SLOT_INTERVAL_MS = SLOT_INTERVAL_MINUTES * 60 * 1000;
const CLAIM_LEASE_MS = 5 * 60 * 1000;
const RESERVED_STATUSES = ["accepted", "reschedule_requested", "confirmed"];

const getAppointmentConfig = () => {
  const durationMinutes = Number(process.env.APPOINTMENT_DURATION_MINUTES || 60);
  const bufferMinutes = Number(process.env.APPOINTMENT_BUFFER_MINUTES || 30);

  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0 ||
    durationMinutes % SLOT_INTERVAL_MINUTES !== 0 ||
    !Number.isInteger(bufferMinutes) ||
    bufferMinutes < 0 ||
    bufferMinutes % SLOT_INTERVAL_MINUTES !== 0
  ) {
    throw new Error(
      "Appointment duration and buffer must be valid 15-minute increments."
    );
  }

  return { durationMinutes, bufferMinutes };
};

const isSlotAligned = (date) =>
  date instanceof Date &&
  Number.isFinite(date.getTime()) &&
  date.getUTCSeconds() === 0 &&
  date.getUTCMilliseconds() === 0 &&
  date.getUTCMinutes() % SLOT_INTERVAL_MINUTES === 0;

const getSlotStarts = (date) => {
  if (!isSlotAligned(date)) {
    throw new Error("Appointment times must use 15-minute increments.");
  }

  const { durationMinutes, bufferMinutes } = getAppointmentConfig();
  const firstSlot = date.getTime() - bufferMinutes * 60 * 1000;
  const endTime = date.getTime() + (durationMinutes + bufferMinutes) * 60 * 1000;
  const slots = [];

  for (let slot = firstSlot; slot < endTime; slot += SLOT_INTERVAL_MS) {
    slots.push(new Date(slot));
  }

  return slots;
};

const getConflict = async ({
  landlordId,
  propertyId,
  slotStarts,
  appointmentId,
}) => {
  if (!slotStarts.length) return null;

  const query = {
    landlord: landlordId,
    slotStart: { $in: slotStarts },
  };
  if (appointmentId) query.appointment = { $ne: appointmentId };

  while (true) {
    const conflictingSlot = await AppointmentSlot.findOne(query)
      .select("property appointment slotStart")
      .lean();
    if (!conflictingSlot) return null;

    const owner = await Appointment.findById(conflictingSlot.appointment)
      .select("status reservedSlots processingAt")
      .lean();
    const slotIsRecorded = owner?.reservedSlots?.some(
      (slot) => new Date(slot).getTime() === conflictingSlot.slotStart.getTime()
    );
    const hasLiveClaim =
      owner?.processingAt &&
      owner.processingAt.getTime() >= Date.now() - CLAIM_LEASE_MS;
    if (
      (slotIsRecorded && RESERVED_STATUSES.includes(owner.status)) ||
      hasLiveClaim
    ) {
      return conflictingSlot.property.toString() === propertyId.toString()
        ? "This property already has a viewing scheduled around that time."
        : "The landlord has another viewing scheduled around that time.";
    }

    const cleanup = await AppointmentSlot.deleteOne({
      _id: conflictingSlot._id,
    });
    if (!cleanup.deletedCount) {
      return "The landlord has another viewing scheduled around that time.";
    }
  }
};

const getDuplicateKeyError = (error) =>
  error.code === 11000 ||
  error.writeErrors?.some((writeError) => writeError.code === 11000);

const reserveAppointmentSlots = async ({ appointment, slotStarts }) => {
  const uniqueSlots = [
    ...new Map(slotStarts.map((slot) => [slot.getTime(), slot])).values(),
  ].sort((left, right) => left - right);
  const existingSlots = (appointment.reservedSlots || []).map(
    (slot) => new Date(slot)
  );
  const existingTimes = new Set(existingSlots.map((slot) => slot.getTime()));
  const newSlots = uniqueSlots.filter(
    (slot) => !existingTimes.has(slot.getTime())
  );

  const conflictMessage = await getConflict({
    landlordId: appointment.landlord,
    propertyId: appointment.property,
    slotStarts: uniqueSlots,
    appointmentId: appointment._id,
  });
  if (conflictMessage) {
    const error = new Error(conflictMessage);
    error.name = "AppointmentConflictError";
    throw error;
  }

  if (newSlots.length) {
    try {
      await AppointmentSlot.insertMany(
        newSlots.map((slotStart) => ({
          landlord: appointment.landlord,
          property: appointment.property,
          appointment: appointment._id,
          slotStart,
        }))
      );
    } catch (error) {
      await AppointmentSlot.deleteMany({
        appointment: appointment._id,
        slotStart: { $in: newSlots },
      });
      if (getDuplicateKeyError(error)) {
        const conflict = new Error(
          "That viewing time was just booked. Please choose another time."
        );
        conflict.name = "AppointmentConflictError";
        throw conflict;
      }
      throw error;
    }
  }

  return {
    uniqueSlots,
    existingSlots,
    newSlots,
  };
};

const finalizeAppointmentSlots = async (
  appointment,
  token,
  reservation
) => {
  const desiredTimes = new Set(
    reservation.uniqueSlots.map((slot) => slot.getTime())
  );
  const oldSlots = reservation.existingSlots.filter(
    (slot) => !desiredTimes.has(slot.getTime())
  );

  let warning;
  if (oldSlots.length) {
    try {
      await AppointmentSlot.deleteMany({
        appointment: appointment._id,
        slotStart: { $in: oldSlots },
      });
    } catch (error) {
      console.error("Appointment slot release error:", error);
      warning =
        "Appointment updated, but the previous time slot could not be released yet.";
    }
  }

  appointment.reservedSlots = reservation.uniqueSlots;
  try {
    await Appointment.updateOne(
      { _id: appointment._id, processingToken: token },
      { $unset: { processingToken: 1, processingAt: 1 } }
    );
  } catch (error) {
    console.error("Appointment processing lock release error:", error);
    warning = "Appointment updated, but its processing lock could not be released yet.";
  }
  appointment.processingToken = undefined;
  appointment.processingAt = undefined;
  return warning;
};

const saveAppointmentTransition = async ({
  appointment,
  token,
  changes,
  reserveFor = [],
}) => {
  const slotStarts = reserveFor.flatMap(getSlotStarts);
  const reservation = await reserveAppointmentSlots({
    appointment,
    slotStarts,
  });

  try {
    Object.assign(appointment, changes);
    appointment.reservedSlots = reservation.uniqueSlots;
    await appointment.save();
  } catch (error) {
    if (reservation.newSlots.length) {
      await AppointmentSlot.deleteMany({
        appointment: appointment._id,
        slotStart: { $in: reservation.newSlots },
      });
    }
    throw error;
  }

  const warning = await finalizeAppointmentSlots(
    appointment,
    token,
    reservation
  );
  return { appointment, warning };
};

module.exports = {
  SLOT_INTERVAL_MINUTES,
  getAppointmentConfig,
  isSlotAligned,
  getSlotStarts,
  getConflict,
  saveAppointmentTransition,
};
