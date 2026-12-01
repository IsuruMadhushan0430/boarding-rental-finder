const Property = require("../models/Property");
const { processApprovedProperty } = require("../services/savedSearchMatcher");
const { recordAuditEvent } = require("../services/auditLogService");
const { getListingExpiry } = require("../services/propertyLifecycleService");
const { createNotification } = require("../services/notificationService");
const { appendPropertyStatusHistory } = require("../utils/propertyStatusHistory");

// Admin: Get all properties
exports.getAllProperties = async (req, res) => {
  try {
    const {
      status,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    if (status && status !== "All") {
      const allowedStatuses = [
        "Pending",
        "Approved",
        "Rejected",
        "Rented",
        "Expired",
        "Unavailable",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid property status",
        });
      }

      if (status === "Unavailable") {
        filter.status = "Approved";
        filter.isAvailable = false;
        filter.$and = [
          { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
        ];
      } else if (status === "Expired") {
        filter.$and = [
          {
            $or: [
              { status: "Expired" },
              { status: { $in: ["Approved", "Rented"] }, expiresAt: { $lte: new Date() } },
            ],
          },
        ];
      } else {
        filter.status = status;
      }
    }

    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { title: { $regex: escapedSearch, $options: "i" } },
        { "location.city": { $regex: escapedSearch, $options: "i" } },
        { "location.district": { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const currentPage = Number(page);
    const pageSize = Number(limit);

    if (
      !Number.isInteger(currentPage) ||
      currentPage < 1 ||
      !Number.isInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 50
    ) {
      return res.status(400).json({
        message: "Invalid pagination values",
      });
    }

    const skip = (currentPage - 1) * pageSize;

    const [properties, total] = await Promise.all([
      Property.find(filter)
        .populate("landlord", "name email phone")
        .populate("images", "_id filename contentType size")
        .populate("reviewedBy", "name email")
        .populate("statusHistory.actor", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize),

      Property.countDocuments(filter),
    ]);

    res.status(200).json({
      properties,
      pagination: {
        total,
        page: currentPage,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// Admin: Get property statistics
exports.getPropertyStats = async (req, res) => {
  try {
    const now = new Date();
    const [total, pending, approved, rejected, rented, expired, unavailable] =
      await Promise.all([
        Property.countDocuments(),
        Property.countDocuments({ status: "Pending" }),
        Property.countDocuments({ status: "Approved" }),
        Property.countDocuments({ status: "Rejected" }),
        Property.countDocuments({ status: "Rented" }),
        Property.countDocuments({
          $or: [
            { status: "Expired" },
            { status: { $in: ["Approved", "Rented"] }, expiresAt: { $lte: now } },
          ],
        }),
        Property.countDocuments({
          status: "Approved",
          isAvailable: false,
          $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
        }),
      ]);

    res.status(200).json({
      total,
      pending,
      approved,
      rejected,
      rented,
      expired,
      unavailable,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// Admin: Approve or reject property
exports.updatePropertyStatus = async (req, res) => {
  try {
    const { status, adminNote } = req.body;

    const allowedStatuses = ["Approved", "Rejected"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Admin can only approve or reject properties",
      });
    }

    if (
      adminNote !== undefined &&
      (typeof adminNote !== "string" || adminNote.length > 1000)
    ) {
      return res.status(400).json({
        message: "Admin note must be 1000 characters or fewer",
      });
    }

    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    if (property.status !== "Pending") {
      return res.status(400).json({
        message: "Only pending properties can be reviewed",
      });
    }

    property.status = status;
    property.isAvailable = status === "Approved";
    if (status === "Approved") {
      property.publishedAt = new Date();
      property.expiresAt = getListingExpiry(property.publishedAt);
      property.expiredAt = null;
      property.unavailableAt = null;
    }
    property.adminNote = adminNote?.trim() || "";
    property.reviewedBy = req.user._id;
    property.reviewedAt = new Date();
    appendPropertyStatusHistory(property, {
      status,
      actor: req.user._id,
      note: (adminNote?.trim() || `Admin ${status.toLowerCase()} the listing.`).slice(0, 500),
      at: property.reviewedAt,
    });

    await property.save();

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: status === "Approved" ? "PROPERTY_APPROVED" : "PROPERTY_REJECTED",
      entityType: "Property",
      entityId: property._id,
      description: `Admin ${status.toLowerCase()} a property.`,
      metadata: { status },
    });

    if (status === "Approved" && property.isAvailable) {
      try {
        await processApprovedProperty(property);
      } catch (alertError) {
        console.error("Approved property saved-search alert error:", alertError);
      }
    }

    let warning;
    try {
      await createNotification({
        recipient: property.landlord,
        type: "PROPERTY_STATUS_CHANGED",
        title: `Property ${status.toLowerCase()}`,
        message: (
          status === "Approved"
            ? `${property.title} was approved and is listed until ${property.expiresAt.toLocaleDateString("en-LK", { timeZone: "Asia/Colombo" })}.`
            : `${property.title} was not approved.${property.adminNote ? ` Admin note: ${property.adminNote}` : ""}`
        ).slice(0, 500),
        relatedProperty: property._id,
        deduplicationKey: `property-review:${property._id}:${status}:${property.reviewedAt.getTime()}`,
        targetUrl: "/landlord/dashboard",
      });
    } catch (notificationError) {
      console.error("Property review notification error:", notificationError);
      warning = "Property status updated, but its notification could not be saved.";
    }

    res.status(200).json({
      message: `Property ${status.toLowerCase()} successfully`,
      property,
      warning,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};