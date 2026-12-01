const mongoose = require("mongoose");

const discoveryPreferenceSchema = new mongoose.Schema(
  {
    seeker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    propertyTypes: {
      type: [{ type: String, enum: ["Boarding House", "Annex", "House", "Apartment"] }],
      default: [],
    },
    roomTypes: {
      type: [{ type: String, enum: ["Single Room", "Shared Room", "Full House"] }],
      default: [],
    },
    districts: { type: [String], default: [] },
    facilities: {
      type: [{
        type: String,
        enum: [
          "Wi-Fi", "Water", "Electricity", "Kitchen", "Parking",
          "Attached Bathroom", "Furnished", "Air Conditioning", "CCTV",
        ],
      }],
      default: [],
    },
    genderPreference: {
      type: String,
      enum: ["", "Male", "Female"],
      default: "",
    },
    minPrice: { type: Number, min: 0 },
    maxPrice: { type: Number, min: 0 },
    minAvailableRooms: { type: Number, min: 0, max: 100 },
    verifiedLandlordOnly: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DiscoveryPreference", discoveryPreferenceSchema);
