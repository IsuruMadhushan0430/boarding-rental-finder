const mongoose = require("mongoose");

const inquirySchema = new mongoose.Schema(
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

    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    status: {
      type: String,
      enum: ["Pending", "Responded", "Closed"],
      default: "Pending",
    },

    initialMessageReadAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

inquirySchema.index({ landlord: 1, initialMessageReadAt: 1 });
inquirySchema.index({ property: 1, createdAt: -1 });

module.exports = mongoose.model("Inquiry", inquirySchema);