const mongoose = require("mongoose");

const landlordVerificationDocumentSchema = new mongoose.Schema(
  {
    verification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LandlordVerification",
      required: true,
      index: true,
    },
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    contentType: {
      type: String,
      enum: ["image/jpeg", "image/png", "application/pdf"],
      required: true,
    },
    extension: {
      type: String,
      enum: [".jpg", ".jpeg", ".png", ".pdf"],
      required: true,
    },
    size: { type: Number, required: true, min: 1 },
    encryptedData: { type: Buffer, required: true, select: false },
    iv: { type: Buffer, required: true, select: false },
    authTag: { type: Buffer, required: true, select: false },
  },
  { timestamps: true }
);

landlordVerificationDocumentSchema.index({
  verification: 1,
  landlord: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "LandlordVerificationDocument",
  landlordVerificationDocumentSchema
);
