const mongoose = require("mongoose");

const appointmentSlotSchema = new mongoose.Schema(
  {
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
    },
    slotStart: { type: Date, required: true },
  },
  { timestamps: true }
);

appointmentSlotSchema.index(
  { landlord: 1, slotStart: 1 },
  { unique: true }
);
appointmentSlotSchema.index({ appointment: 1 });

module.exports = mongoose.model("AppointmentSlot", appointmentSlotSchema);
