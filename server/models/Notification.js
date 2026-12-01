const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    type: {
      type: String,
      enum: [
        "NEW_MESSAGE",
        "INQUIRY_RECEIVED",
        "INQUIRY_STATUS_UPDATED",
        "APPOINTMENT_UPDATE",
        "LANDLORD_VERIFICATION_UPDATE",
        "PROPERTY_EXPIRING_SOON",
        "PROPERTY_EXPIRED",
        "PROPERTY_RENEWED",
        "PROPERTY_STATUS_CHANGED",
        "SAVED_SEARCH_INSTANT",
        "SAVED_SEARCH_DAILY",
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    relatedInquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Inquiry",
      default: null,
    },
    relatedAppointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    relatedLandlordVerification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LandlordVerification",
      default: null,
    },
    relatedProperty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      default: null,
    },
    relatedSavedSearch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SavedSearch",
      default: null,
    },
    relatedSavedSearchAlert: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SavedSearchAlert",
      default: null,
    },
    targetUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    deduplicationKey: {
      type: String,
      maxlength: 200,
    },
    relatedMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ relatedMessage: 1 }, { unique: true, sparse: true });
notificationSchema.index(
  { deduplicationKey: 1 },
  { unique: true, sparse: true }
);

module.exports = mongoose.model("Notification", notificationSchema);
