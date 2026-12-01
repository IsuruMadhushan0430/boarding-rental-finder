const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} = require("../constants/auditConstants");

const metadataStringPattern = /^[A-Za-z0-9 _-]{1,80}$/;
const allowedChangedFields = new Set([
  "title",
  "description",
  "propertyType",
  "roomType",
  "price",
  "facilities",
  "location",
  "availableRooms",
  "genderPreference",
  "isAvailable",
  "status",
  "expiresAt",
]);

const sanitizeMetadata = (metadata = {}) => {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {};
  }

  const safe = {};
  if (
    typeof metadata.status === "string" &&
    metadataStringPattern.test(metadata.status)
  ) {
    safe.status = metadata.status;
  }
  if (
    typeof metadata.previousStatus === "string" &&
    metadataStringPattern.test(metadata.previousStatus)
  ) {
    safe.previousStatus = metadata.previousStatus;
  }
  if (
    typeof metadata.role === "string" &&
    ["seeker", "landlord", "admin"].includes(metadata.role)
  ) {
    safe.role = metadata.role;
  }
  if (typeof metadata.isActive === "boolean") {
    safe.isActive = metadata.isActive;
  }
  if (
    Number.isInteger(metadata.fileCount) &&
    metadata.fileCount >= 0 &&
    metadata.fileCount <= 2
  ) {
    safe.fileCount = metadata.fileCount;
  }
  if (
    typeof metadata.propertyId === "string" &&
    mongoose.isValidObjectId(metadata.propertyId)
  ) {
    safe.propertyId = metadata.propertyId;
  }
  if (Array.isArray(metadata.changedFields)) {
    safe.changedFields = [
      ...new Set(
        metadata.changedFields.filter((field) =>
          allowedChangedFields.has(field)
        )
      ),
    ];
  }
  return safe;
};

const recordAuditEvent = async ({
  actor = null,
  actorRole = null,
  action,
  entityType,
  entityId = null,
  description,
  metadata,
}) => {
  if (!AUDIT_ACTIONS.includes(action)) {
    throw new Error(`Unsupported audit action: ${action}`);
  }
  if (!AUDIT_ENTITY_TYPES.includes(entityType)) {
    throw new Error(`Unsupported audit entity type: ${entityType}`);
  }

  try {
    await AuditLog.create({
      actor,
      actorRole:
        ["seeker", "landlord", "admin"].includes(actorRole)
          ? actorRole
          : null,
      action,
      entityType,
      entityId,
      description,
      metadata: sanitizeMetadata(metadata),
    });
    return true;
  } catch (error) {
    console.error(
      `Audit log write failed for ${action}:`,
      error.message || "Unknown persistence error"
    );
    return false;
  }
};

module.exports = { recordAuditEvent, sanitizeMetadata };
