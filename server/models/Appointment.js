const mongoose = require("mongoose");

const appointmentStatuses = [
  "pending",
  "accepted",
  "declined",
  "reschedule_requested",
  "confirmed",
  "cancelled",
  "completed",
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: appointmentStatuses, required: true },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    note: { type: String, trim: true, maxlength: 1000, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    seeker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    inquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Inquiry",
      default: null,
    },
    preferredDateTime: { type: Date, required: true },
    proposedDateTime: { type: Date, default: null },
    confirmedDateTime: { type: Date, default: null },
    viewingType: {
      type: String,
      enum: ["in-person", "virtual"],
      required: true,
    },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    landlordNote: { type: String, trim: true, maxlength: 1000, default: "" },
    declineReason: { type: String, trim: true, maxlength: 500, default: "" },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    status: {
      type: String,
      enum: appointmentStatuses,
      default: "pending",
      index: true,
    },
    statusBeforeReschedule: {
      type: String,
      enum: ["pending", "accepted"],
      default: null,
    },
    respondedAt: { type: Date, default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
    activeKey: { type: String },
    reservedSlots: { type: [Date], default: [] },
    processingToken: { type: String },
    processingAt: { type: Date },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

appointmentSchema.index({ seeker: 1, createdAt: -1 });
appointmentSchema.index({ landlord: 1, createdAt: -1 });
appointmentSchema.index({ property: 1, createdAt: -1 });
appointmentSchema.index({ landlord: 1, status: 1, confirmedDateTime: 1 });
appointmentSchema.index({ activeKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Appointment", appointmentSchema);
