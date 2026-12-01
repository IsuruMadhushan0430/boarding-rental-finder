const path = require("path");
const mongoose = require("mongoose");
const LandlordVerification = require("../models/LandlordVerification");
const LandlordVerificationDocument = require("../models/LandlordVerificationDocument");
const User = require("../models/User");
const { createNotification } = require("../services/notificationService");
const { recordAuditEvent } = require("../services/auditLogService");
const {
  encryptBuffer,
  decryptBuffer,
  VerificationEncryptionKeyError,
} = require("../services/verificationCrypto");
const {
  IDENTIFICATION_TYPES,
  VERIFICATION_STATUSES,
} = require("../constants/auditConstants");
const { isValidObjectId } = require("../utils/idValidation");

const reviewStatuses = new Set([
  "under_review",
  "verified",
  "rejected",
  "resubmission_required",
]);
const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".pdf"]);

class VerificationRequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const cleanText = (value) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

const readApplicationFields = (body) => {
  const fullName = cleanText(body.fullName);
  const identificationType = cleanText(body.identificationType);
  const identificationNumber = cleanText(body.identificationNumber)
    .replace(/\s+/g, "")
    .toUpperCase();

  if (!fullName || fullName.length > 120) {
    throw new VerificationRequestError("Enter your full legal name.");
  }
  if (!IDENTIFICATION_TYPES.includes(identificationType)) {
    throw new VerificationRequestError("Select a valid identification type.");
  }
  if (
    identificationType === "national_id" &&
    !/^(?:\d{9}[VX]|\d{12})$/.test(identificationNumber)
  ) {
    throw new VerificationRequestError("Enter a valid national identity number.");
  }
  if (
    identificationType === "passport" &&
    !/^[A-Z0-9]{6,20}$/.test(identificationNumber)
  ) {
    throw new VerificationRequestError("Enter a valid passport number.");
  }
  return {
    fullName,
    identificationType,
    identificationNumber,
  };
};

const validateDocumentFile = (file) => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  if (!allowedExtensions.has(extension)) {
    throw new VerificationRequestError(
      "Upload a PDF, JPEG, or PNG verification document."
    );
  }

  const signature = file.buffer.subarray(0, 8);
  let contentType;
  let signatureMatches = false;
  if (
    extension === ".jpg" ||
    extension === ".jpeg"
  ) {
    contentType = "image/jpeg";
    signatureMatches =
      signature.length >= 3 &&
      signature[0] === 0xff &&
      signature[1] === 0xd8 &&
      signature[2] === 0xff;
  } else if (extension === ".png") {
    contentType = "image/png";
    signatureMatches =
      signature.length >= 8 &&
      signature.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  } else {
    contentType = "application/pdf";
    signatureMatches = signature.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  if (file.mimetype !== contentType || !signatureMatches) {
    throw new VerificationRequestError(
      "The document file type does not match its contents."
    );
  }

  return { extension, contentType };
};

const toPublicVerification = (verification, includeOwner = false) => {
  if (!verification) return null;
  const output = {
    _id: verification._id,
    status: verification.status,
    fullName: verification.fullName,
    identificationType: verification.identificationType,
    maskedIdentificationNumber: verification.identificationNumberLast4
      ? `****${verification.identificationNumberLast4}`
      : "",
    documents: (verification.documents || []).map((document) => ({
      _id: document._id,
      contentType: document.contentType,
      size: document.size,
      createdAt: document.createdAt,
    })),
    adminReviewer: verification.adminReviewer || null,
    adminNotes: verification.adminNotes,
    rejectionReason: verification.rejectionReason,
    submittedAt: verification.submittedAt,
    reviewedAt: verification.reviewedAt,
    reviewHistory: (verification.reviewHistory || []).map((entry) => ({
      status: entry.status,
      note: entry.note,
      reviewedAt: entry.reviewedAt,
      reviewer: entry.reviewer || null,
    })),
  };

  if (includeOwner) output.landlord = verification.landlord || null;
  return output;
};

const handleControllerError = (res, error, context) => {
  if (error instanceof VerificationRequestError) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error instanceof VerificationEncryptionKeyError) {
    return res.status(error.status).json({ message: error.message });
  }
  console.error(`${context}:`, error);
  return res.status(500).json({ message: "Unable to process verification request." });
};

const getMyVerification = async (req, res) => {
  try {
    const verification = await LandlordVerification.findOne({
      landlord: req.user._id,
    })
      .select("+identificationNumberLast4")
      .populate("documents", "contentType size createdAt")
      .populate("adminReviewer", "name")
      .populate("reviewHistory.reviewer", "name")
      .lean();

    res.status(200).json({
      status:
        verification?.status ||
        req.user.landlordVerificationStatus ||
        "not_submitted",
      verification: toPublicVerification(verification),
    });
  } catch (error) {
    return handleControllerError(res, error, "Get landlord verification error");
  }
};

const createEncryptedDocuments = async (files, verificationId, landlordId) => {
  const documents = [];
  for (const file of files) {
    const { extension, contentType } = validateDocumentFile(file);
    const encrypted = encryptBuffer(file.buffer);
    documents.push({
      verification: verificationId,
      landlord: landlordId,
      contentType,
      extension,
      size: file.size,
      encryptedData: encrypted.encryptedData,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
    });
  }
  return LandlordVerificationDocument.insertMany(documents);
};

const submitVerification = async (req, res) => {
  let newlyCreatedDocuments = [];
  let verification;
  let documentsCommitted = false;
  try {
    const fields = readApplicationFields(req.body || {});
    if (!Array.isArray(req.files) || req.files.length < 1 || req.files.length > 2) {
      throw new VerificationRequestError(
        "Upload one identity document. A second file may be used for its reverse side."
      );
    }

    const currentVerification = await LandlordVerification.findOne({
      landlord: req.user._id,
    });
    if (
      currentVerification &&
      !["rejected", "resubmission_required"].includes(currentVerification.status)
    ) {
      throw new VerificationRequestError(
        "Your verification application cannot be changed while it is under review or verified.",
        409
      );
    }

    const encryptedIdentity = encryptBuffer(
      Buffer.from(fields.identificationNumber, "utf8")
    );
    const verificationId = currentVerification
      ? currentVerification._id
      : new mongoose.Types.ObjectId();

    newlyCreatedDocuments = await createEncryptedDocuments(
      req.files,
      verificationId,
      req.user._id
    );
    const previousDocumentIds = currentVerification
      ? currentVerification.documents
      : [];

    verification =
      currentVerification ||
      new LandlordVerification({
        _id: verificationId,
        landlord: req.user._id,
      });
    verification.fullName = fields.fullName;
    verification.identificationType = fields.identificationType;
    verification.identificationNumberEncrypted =
      encryptedIdentity.encryptedData;
    verification.identificationNumberIv = encryptedIdentity.iv;
    verification.identificationNumberAuthTag = encryptedIdentity.authTag;
    verification.identificationNumberLast4 =
      fields.identificationNumber.slice(-4);
    verification.documents = newlyCreatedDocuments.map((document) => document._id);
    verification.status = "pending";
    verification.adminReviewer = null;
    verification.adminNotes = "";
    verification.rejectionReason = "";
    verification.submittedAt = new Date();
    verification.reviewedAt = null;

    const previousStatus = currentVerification
      ? currentVerification.status
      : "not_submitted";
    await verification.save();
    documentsCommitted = true;
    const userUpdate = await User.updateOne(
      { _id: req.user._id, role: "landlord" },
      { $set: { landlordVerificationStatus: "pending" } }
    );
    if (!userUpdate.matchedCount) {
      return res.status(404).json({ message: "Landlord account not found." });
    }
    if (previousDocumentIds.length) {
      await LandlordVerificationDocument.deleteMany({
        _id: { $in: previousDocumentIds },
        verification: verification._id,
        landlord: req.user._id,
      });
    }

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: currentVerification
        ? "LANDLORD_VERIFICATION_UPDATED"
        : "LANDLORD_VERIFICATION_SUBMITTED",
      entityType: "LandlordVerification",
      entityId: verification._id,
      description: currentVerification
        ? "Landlord resubmitted verification information."
        : "Landlord submitted verification information.",
      metadata: {
        status: "pending",
        previousStatus,
        fileCount: newlyCreatedDocuments.length,
      },
    });

    res.status(currentVerification ? 200 : 201).json({
      message: "Your verification application was submitted for review.",
      status: "pending",
    });
  } catch (error) {
    if (newlyCreatedDocuments.length && !documentsCommitted) {
      await LandlordVerificationDocument.deleteMany({
        _id: { $in: newlyCreatedDocuments.map((document) => document._id) },
        landlord: req.user._id,
      }).catch((cleanupError) => {
        console.error("Verification document cleanup failed:", cleanupError.message);
      });
    }
    return handleControllerError(res, error, "Submit landlord verification error");
  }
};

const getAdminVerifications = async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const requestedLimit = Number(req.query.limit || 20);
    const status = req.query.status;
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(requestedLimit) ||
      requestedLimit < 1 ||
      requestedLimit > 50
    ) {
      return res.status(400).json({ message: "Invalid pagination values." });
    }
    if (status && !VERIFICATION_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid verification status." });
    }

    const filter = status ? { status } : {};
    const [verifications, total, statusCounts] = await Promise.all([
      LandlordVerification.find(filter)
        .select("+identificationNumberLast4")
        .populate("landlord", "name email phone landlordVerificationStatus")
        .populate("documents", "contentType size createdAt")
        .populate("adminReviewer", "name")
        .sort({ submittedAt: -1, _id: -1 })
        .skip((page - 1) * requestedLimit)
        .limit(requestedLimit)
        .lean(),
      LandlordVerification.countDocuments(filter),
      LandlordVerification.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    res.status(200).json({
      verifications: verifications.map((item) =>
        toPublicVerification(item, true)
      ),
      statusCounts: statusCounts.reduce((counts, item) => {
        counts[item._id] = item.count;
        return counts;
      }, {}),
      pagination: {
        page,
        limit: requestedLimit,
        total,
        totalPages: Math.ceil(total / requestedLimit),
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Admin verification list error");
  }
};

const getAdminVerification = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid verification ID." });
    }
    const verification = await LandlordVerification.findById(id)
      .select("+identificationNumberLast4")
      .populate("landlord", "name email phone landlordVerificationStatus")
      .populate("documents", "contentType size createdAt")
      .populate("adminReviewer", "name")
      .populate("reviewHistory.reviewer", "name")
      .lean();

    if (!verification) {
      return res.status(404).json({ message: "Verification application not found." });
    }
    res.status(200).json({ verification: toPublicVerification(verification, true) });
  } catch (error) {
    return handleControllerError(res, error, "Admin verification detail error");
  }
};

const reviewVerification = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body || {};
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid verification ID." });
    }
    if (!reviewStatuses.has(status)) {
      return res.status(400).json({ message: "Select a valid review decision." });
    }
    const safeNote = typeof note === "string" ? note.trim() : "";
    if (safeNote.length > 1000) {
      return res.status(400).json({ message: "Review notes are limited to 1000 characters." });
    }
    if (
      ["rejected", "resubmission_required"].includes(status) &&
      !safeNote
    ) {
      return res.status(400).json({
        message: "Provide a reason when rejecting or requesting resubmission.",
      });
    }

    const verification = await LandlordVerification.findById(id);
    if (!verification) {
      return res.status(404).json({ message: "Verification application not found." });
    }
    if (verification.status === status) {
      return res.status(409).json({
        message: "This verification application already has that status.",
      });
    }
    if (verification.status === "verified" && status === "under_review") {
      return res.status(409).json({
        message: "A verified application cannot be moved back to review.",
      });
    }

    const previousStatus = verification.status;
    const now = new Date();
    if (status !== "verified") {
      const userUpdate = await User.updateOne(
        { _id: verification.landlord, role: "landlord" },
        { $set: { landlordVerificationStatus: status } }
      );
      if (!userUpdate.matchedCount) {
        return res.status(404).json({ message: "Landlord account not found." });
      }
    }

    verification.status = status;
    verification.adminReviewer = req.user._id;
    verification.adminNotes = safeNote;
    verification.rejectionReason = status === "rejected" ? safeNote : "";
    verification.reviewedAt = now;
    verification.reviewHistory.push({
      reviewer: req.user._id,
      status,
      note: safeNote,
      reviewedAt: now,
    });
    await verification.save();

    if (status === "verified") {
      const userUpdate = await User.updateOne(
        { _id: verification.landlord, role: "landlord" },
        { $set: { landlordVerificationStatus: "verified" } }
      );
      if (!userUpdate.matchedCount) {
        verification.status = previousStatus;
        verification.adminReviewer = null;
        verification.adminNotes = "";
        verification.rejectionReason = "";
        verification.reviewedAt = null;
        verification.reviewHistory.pop();
        await verification.save();
        return res.status(404).json({ message: "Landlord account not found." });
      }
    }

    const actionByStatus = {
      under_review: "LANDLORD_VERIFICATION_UNDER_REVIEW",
      verified: "LANDLORD_VERIFICATION_APPROVED",
      rejected: "LANDLORD_VERIFICATION_REJECTED",
      resubmission_required: "LANDLORD_VERIFICATION_RESUBMISSION_REQUESTED",
    };
    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: actionByStatus[status],
      entityType: "LandlordVerification",
      entityId: verification._id,
      description: `Admin changed landlord verification status to ${status}.`,
      metadata: { status, previousStatus },
    });

    try {
      await createNotification({
        recipient: verification.landlord,
        sender: req.user._id,
        type: "LANDLORD_VERIFICATION_UPDATE",
        title: "Landlord verification updated",
        message:
          "Your landlord verification status was updated. Sign in to view the result.",
        relatedLandlordVerification: verification._id,
        targetUrl: "/landlord/verification",
      });
    } catch (notificationError) {
      console.error(
        "Landlord verification notification error:",
        notificationError.message || "Unknown notification error"
      );
    }

    res.status(200).json({
      message: "Verification decision saved.",
      verification: {
        _id: verification._id,
        status: verification.status,
        reviewedAt: verification.reviewedAt,
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Review landlord verification error");
  }
};

const getVerificationDocument = async (req, res) => {
  try {
    const { id, documentId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Invalid verification document ID." });
    }
    const verification = await LandlordVerification.findById(id).select(
      "landlord"
    );
    if (!verification) {
      return res.status(404).json({ message: "Verification application not found." });
    }
    if (
      req.user.role !== "admin" &&
      verification.landlord.toString() !== req.user._id.toString()
    ) {
      return res.status(404).json({ message: "Verification document not found." });
    }

    const document = await LandlordVerificationDocument.findOne({
      _id: documentId,
      verification: verification._id,
      landlord: verification.landlord,
    }).select("+encryptedData +iv +authTag");
    if (!document) {
      return res.status(404).json({ message: "Verification document not found." });
    }

    const decrypted = decryptBuffer({
      encryptedData: document.encryptedData,
      iv: document.iv,
      authTag: document.authTag,
    });
    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: "LANDLORD_VERIFICATION_DOCUMENT_VIEWED",
      entityType: "LandlordVerification",
      entityId: verification._id,
      description: "An authorized user accessed a verification document.",
    });

    res.set({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Type": document.contentType,
      "Content-Length": decrypted.length,
      "Content-Disposition": `inline; filename="verification-document${document.extension}"`,
    });
    return res.status(200).send(decrypted);
  } catch (error) {
    return handleControllerError(res, error, "Get verification document error");
  }
};

module.exports = {
  getMyVerification,
  submitVerification,
  getAdminVerifications,
  getAdminVerification,
  reviewVerification,
  getVerificationDocument,
  validateDocumentFile,
};
