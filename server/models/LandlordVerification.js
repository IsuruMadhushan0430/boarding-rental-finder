const mongoose = require("mongoose");
const {
  IDENTIFICATION_TYPES,
  VERIFICATION_STATUSES,
} = require("../constants/auditConstants");

const reviewHistorySchema = new mongoose.Schema(
  {
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: VERIFICATION_STATUSES,
      required: true,
    },
    note: { type: String, trim: true, maxlength: 1000, default: "" },
    reviewedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const landlordVerificationSchema = new mongoose.Schema(
  {
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    fullName: { type: String, trim: true, maxlength: 120, required: true },
    identificationType: {
      type: String,
      enum: IDENTIFICATION_TYPES,
      required: true,
    },
    identificationNumberEncrypted: {
      type: Buffer,
      required: true,
      select: false,
    },
    identificationNumberIv: { type: Buffer, required: true, select: false },
    identificationNumberAuthTag: {
      type: Buffer,
      required: true,
      select: false,
    },
    identificationNumberLast4: {
      type: String,
      required: true,
      select: false,
    },
    documents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "LandlordVerificationDocument",
      },
    ],
    status: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: "pending",
      index: true,
    },
    adminReviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    adminNotes: { type: String, trim: true, maxlength: 1000, default: "" },
    rejectionReason: { type: String, trim: true, maxlength: 1000, default: "" },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date, default: null },
    reviewHistory: { type: [reviewHistorySchema], default: [] },
  },
  { timestamps: true }
);

landlordVerificationSchema.index({ status: 1, submittedAt: -1 });

module.exports = mongoose.model(
  "LandlordVerification",
  landlordVerificationSchema
);
