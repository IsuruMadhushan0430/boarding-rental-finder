const mongoose = require("mongoose");

const savedPropertySchema = new mongoose.Schema(
  {
    seeker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
  },
  { timestamps: true }
);

savedPropertySchema.index(
  { seeker: 1, property: 1 },
  { unique: true }
);
savedPropertySchema.index({ property: 1, createdAt: -1 });

module.exports = mongoose.model("SavedProperty", savedPropertySchema);
