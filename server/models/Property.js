
const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema(
  {
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
    },

    propertyType: {
      type: String,
      enum: [
        "Boarding House",
        "Annex",
        "House",
        "Apartment",
      ],
      required: true,
    },

    roomType: {
      type: String,
      enum: [
        "Single Room",
        "Shared Room",
        "Full House",
      ],
      required: true,
    },

    price: {
      type: Number,
      required: true,
      min: 1,
    },

    facilities: {
      type: [String],
      default: [],
    },

    images: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "PropertyImage",
      },
    ],

    location: {
      address: {
        type: String,
        required: true,
      },

      city: {
        type: String,
        required: true,
      },

      district: {
        type: String,
        required: true,
      },

      coordinates: {
        lat: Number,
        lng: Number,
      },
      point: {
        type: {
          type: String,
          enum: ["Point"],
        },
        coordinates: {
          type: [Number],
          validate: {
            validator: (coordinates) =>
              Array.isArray(coordinates) &&
              coordinates.length === 2 &&
              Number.isFinite(coordinates[0]) &&
              Number.isFinite(coordinates[1]) &&
              coordinates[0] >= -180 &&
              coordinates[0] <= 180 &&
              coordinates[1] >= -90 &&
              coordinates[1] <= 90,
            message: "Invalid GeoJSON coordinates.",
          },
        },
      },
    },

    availableRooms: {
      type: Number,
      required: true,
      min: 0,
    },

    genderPreference: {
      type: String,
      enum: ["Any", "Male", "Female"],
      default: "Any",
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Approved",
        "Rejected",
        "Rented",
        "Expired",
      ],
      default: "Pending",
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    publishedAt: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    lastRenewedAt: {
      type: Date,
      default: null,
    },

    expiredAt: {
      type: Date,
      default: null,
    },

    unavailableAt: {
      type: Date,
      default: null,
    },

    rentedAt: {
      type: Date,
      default: null,
    },

    adminNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
    statusHistory: {
      type: [
        new mongoose.Schema(
          {
            status: {
              type: String,
              enum: ["Pending", "Approved", "Rejected", "Rented", "Expired", "Unavailable"],
              required: true,
            },
            actor: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "User",
              default: null,
            },
            note: {
              type: String,
              trim: true,
              maxlength: 500,
              default: "",
            },
            at: {
              type: Date,
              default: Date.now,
            },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
  );

propertySchema.index({ status: 1, expiresAt: 1 });
propertySchema.index({ landlord: 1, createdAt: -1 });
propertySchema.index({ "location.point": "2dsphere" });

module.exports = mongoose.model(
  "Property",
  propertySchema
);
