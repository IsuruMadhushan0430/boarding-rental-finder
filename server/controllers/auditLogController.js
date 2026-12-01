const AuditLog = require("../models/AuditLog");
const User = require("../models/User");
const {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} = require("../constants/auditConstants");
const { isValidObjectId } = require("../utils/idValidation");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseDateFilter = (value, isEndDate = false) => {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 40) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      return null;
    }
    if (isEndDate) date.setUTCDate(date.getUTCDate() + 1);
    return date;
  }

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return date;
};

const getAuditLogs = async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const requestedLimit = Number(req.query.limit || 20);
    const { action, entityType, actor, startDate, endDate } = req.query;

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(requestedLimit) ||
      requestedLimit < 1 ||
      requestedLimit > 50
    ) {
      return res.status(400).json({ message: "Invalid pagination values." });
    }
    if (action && !AUDIT_ACTIONS.includes(action)) {
      return res.status(400).json({ message: "Invalid audit action filter." });
    }
    if (entityType && !AUDIT_ENTITY_TYPES.includes(entityType)) {
      return res.status(400).json({ message: "Invalid entity type filter." });
    }

    const start = parseDateFilter(startDate);
    const end = parseDateFilter(endDate, true);
    if ((startDate !== undefined && !start) || (endDate !== undefined && !end)) {
      return res.status(400).json({ message: "Invalid date range." });
    }
    if (start && end && start >= end) {
      return res.status(400).json({ message: "Start date must be before end date." });
    }

    const filter = {};
    if (action) filter.action = action;
    if (entityType) filter.entityType = entityType;
    if (start || end) {
      filter.createdAt = {};
      if (start) filter.createdAt.$gte = start;
      if (end) filter.createdAt.$lt = end;
    }

    if (actor) {
      if (typeof actor !== "string" || actor.length > 100) {
        return res.status(400).json({ message: "Invalid actor filter." });
      }
      if (!actor.trim()) {
        return res.status(400).json({ message: "Invalid actor filter." });
      }
      if (isValidObjectId(actor)) {
        filter.actor = actor;
      } else {
        const users = await User.find({
          role: { $in: ["seeker", "landlord", "admin"] },
          name: { $regex: escapeRegex(actor.trim()), $options: "i" },
        })
          .select("_id")
          .limit(100)
          .lean();
        const actorIds = users.map((user) => user._id);
        filter.actor = { $in: actorIds };
      }
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .select("-__v")
        .populate("actor", "name role")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * requestedLimit)
        .limit(requestedLimit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.status(200).json({
      logs,
      pagination: {
        page,
        limit: requestedLimit,
        total,
        totalPages: Math.ceil(total / requestedLimit),
      },
    });
  } catch (error) {
    console.error("Audit log retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve audit logs." });
  }
};

module.exports = { getAuditLogs };
