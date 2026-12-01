const mongoose = require("mongoose");

const savedSearchSchema = new mongoose.Schema(
  {
    seeker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    filters: {
      search: { type: String, trim: true, maxlength: 100, default: "" },
      city: { type: String, trim: true, maxlength: 100, default: "" },
      district: { type: String, trim: true, maxlength: 60, default: "" },
      minPrice: { type: Number, min: 0 },
      maxPrice: { type: Number, min: 0 },
      propertyType: {
        type: String,
        enum: ["", "Boarding House", "Annex", "House", "Apartment"],
        default: "",
      },
      roomType: {
        type: String,
        enum: ["", "Single Room", "Shared Room", "Full House"],
        default: "",
      },
      facilities: { type: [String], default: [] },
      genderPreference: { type: String, enum: ["", "Male", "Female"], default: "" },
      minAvailableRooms: { type: Number, min: 0, max: 100 },
      verifiedLandlordOnly: { type: Boolean, default: false },
      recentDays: { type: Number, enum: [7, 30, 90] },
      sort: {
        type: String,
        enum: ["relevance", "price_asc", "price_desc", "newest", "most_viewed", "most_popular"],
        default: "relevance",
      },
    },
    alertEnabled: { type: Boolean, default: true },
    notificationFrequency: {
      type: String,
      enum: ["instant", "daily"],
      default: "instant",
    },
    lastCheckedAt: { type: Date, default: null },
    lastNotifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

savedSearchSchema.index({ seeker: 1, createdAt: -1 });
savedSearchSchema.index({
  alertEnabled: 1,
  "filters.propertyType": 1,
  "filters.roomType": 1,
  "filters.minPrice": 1,
  "filters.maxPrice": 1,
});

module.exports = mongoose.model("SavedSearch", savedSearchSchema);
