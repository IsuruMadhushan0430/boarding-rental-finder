const mongoose = require("mongoose");

const propertyViewSchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    visitorKey: {
      type: String,
      required: true,
      select: false,
    },
    dedupeBucket: {
      type: Number,
      required: true,
    },
    viewedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    isUnique: {
      type: Boolean,
      required: true,
      default: false,
    },
    source: {
      type: String,
      enum: ["direct", "search", "saved", "alert", "other"],
      default: "other",
    },
  },
  { timestamps: true }
);

propertyViewSchema.index({ property: 1, viewedAt: -1 });
propertyViewSchema.index({ visitorKey: 1, property: 1, isUnique: 1, viewedAt: -1 });
propertyViewSchema.index(
  { visitorKey: 1, property: 1, dedupeBucket: 1 },
  { unique: true, partialFilterExpression: { isUnique: true } }
);
module.exports = mongoose.model("PropertyView", propertyViewSchema);
