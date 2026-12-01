
const mongoose = require("mongoose");
const { VERIFICATION_STATUSES } = require("../constants/auditConstants");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    role: {
      type: String,
      enum: ["landlord", "seeker", "admin"],
      default: "seeker",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
    authTokenVersion: {
      type: Number,
      default: 0,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    landlordVerificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: "not_submitted",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);
