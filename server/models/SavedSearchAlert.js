const mongoose = require("mongoose");

const savedSearchAlertSchema = new mongoose.Schema(
  {
    savedSearch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SavedSearch",
      required: true,
    },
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
    notification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notification",
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "sent", "skipped"],
      default: "pending",
    },
  },
  { timestamps: true }
);

savedSearchAlertSchema.index(
  { savedSearch: 1, property: 1 },
  { unique: true }
);
savedSearchAlertSchema.index({ status: 1, savedSearch: 1 });
savedSearchAlertSchema.index({ status: 1, createdAt: 1, savedSearch: 1 });

module.exports = mongoose.model("SavedSearchAlert", savedSearchAlertSchema);
