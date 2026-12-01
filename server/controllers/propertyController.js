
const Property = require("../models/Property");
const { recordAuditEvent } = require("../services/auditLogService");
const { createNotification } = require("../services/notificationService");
const { getListingExpiry } = require("../services/propertyLifecycleService");
const { processApprovedProperty } = require("../services/savedSearchMatcher");
const { appendPropertyStatusHistory } = require("../utils/propertyStatusHistory");
const { normalizePropertyLocation } = require("../utils/propertyCoordinates");
const mongoose = require("mongoose");

const isValidObjectId = (id) =>
  /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);

// CREATE PROPERTY
const createProperty = async (req, res) => {
  try {
    const {
      title,
      description,
      propertyType,
      roomType,
      price,
      facilities,
      location,
      availableRooms,
      genderPreference,
    } = req.body;

    // Validate required fields
    if (
      !title ||
      !description ||
      !propertyType ||
      !roomType ||
      price === undefined ||
      !location?.address ||
      !location?.city ||
      !location?.district ||
      availableRooms === undefined
    ) {
      return res.status(400).json({
        message: "Please provide all required fields",
      });
    }

    if (
      !Number.isFinite(Number(price)) ||
      Number(price) <= 0 ||
      !Number.isInteger(Number(availableRooms)) ||
      Number(availableRooms) < 0
    ) {
      return res.status(400).json({
        message: "Invalid price or room count",
      });
    }

    const normalizedLocation = normalizePropertyLocation(location);

    // Create property
    const property = await Property.create({
      landlord: req.user._id,
      title,
      description,
      propertyType,
      roomType,
      price: Number(price),
      facilities: Array.isArray(facilities)
        ? facilities
        : [],
      location: normalizedLocation,
      availableRooms: Number(availableRooms),
      genderPreference,
      statusHistory: [
        {
          status: "Pending",
          actor: req.user._id,
          note: "Submitted for admin approval.",
        },
      ],
    });

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: "PROPERTY_SUBMITTED_FOR_APPROVAL",
      entityType: "Property",
      entityId: property._id,
      description: "Landlord submitted a property for approval.",
      metadata: { status: property.status },
    });

    res.status(201).json({
      success: true,
      message: "Property created successfully",
      property,
    });

  } catch (error) {
    if (error.name === "CoordinateInputError") {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({
      message: "Failed to create property",
      error: error.message,
    });
  }
};

// GET LANDLORD PROPERTIES
const getMyProperties = async (req, res) => {
  try {
    const properties = await Property.find({
      landlord: req.user._id,
    })
      .populate("statusHistory.actor", "name")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: properties.length,
      properties,
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to retrieve properties",
      error: error.message,
    });
  }
};

// GET SINGLE PROPERTY
const getPropertyById = async (req, res) => {
  try {
    const property = await Property.findOne({
      _id: req.params.id,
      landlord: req.user._id,
    });

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    res.status(200).json({
      success: true,
      property,
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to retrieve property",
    });
  }
};

// UPDATE PROPERTY
const updateProperty = async (req, res) => {
  try {
    const allowedFields = [
      "title",
      "description",
      "propertyType",
      "roomType",
      "price",
      "facilities",
      "location",
      "availableRooms",
      "genderPreference",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = field === "location"
          ? normalizePropertyLocation(req.body[field])
          : req.body[field];
      }
    });

    const property = await Property.findOneAndUpdate(
      {
        _id: req.params.id,
        landlord: req.user._id,
      },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    const changedFields = Object.keys(updates);
    if (changedFields.length) {
      await recordAuditEvent({
        actor: req.user._id,
        actorRole: req.user.role,
        action: updates.isAvailable !== undefined
          ? "PROPERTY_AVAILABILITY_CHANGED"
          : "PROPERTY_UPDATED",
        entityType: "Property",
        entityId: property._id,
        description: updates.isAvailable !== undefined
          ? "Landlord changed property availability."
          : "Landlord updated a property.",
        metadata: { changedFields },
      });
    }

    res.status(200).json({
      success: true,
      message: "Property updated successfully",
      property,
    });

  } catch (error) {
    if (error.name === "CoordinateInputError") {
      return res.status(400).json({ message: error.message });
    }
    res.status(400).json({
      message: "Property update failed",
      error: error.message,
    });
  }
};

// DELETE PROPERTY
const deleteProperty = async (req, res) => {
  try {
    const property = await Property.findOneAndDelete({
      _id: req.params.id,
      landlord: req.user._id,
    });

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: "PROPERTY_DELETED",
      entityType: "Property",
      entityId: property._id,
      description: "Landlord deleted a property.",
    });

    res.status(200).json({
      success: true,
      message: "Property deleted successfully",
    });

  } catch (error) {
    res.status(500).json({
      message: "Property deletion failed",
    });
  }
};

// LANDLORD DASHBOARD STATISTICS
const getDashboardStats = async (req, res) => {
  try {
    const landlordId = req.user._id;

    const totalProperties = await Property.countDocuments({
      landlord: landlordId,
    });

    const availableProperties = await Property.countDocuments({
      landlord: landlordId,
      status: "Approved",
      isAvailable: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    });

    const pendingProperties = await Property.countDocuments({
      landlord: landlordId,
      status: "Pending",
    });

    const rentedProperties = await Property.countDocuments({
      landlord: landlordId,
      status: "Rented",
    });
    const expiredProperties = await Property.countDocuments({
      landlord: landlordId,
      $or: [
        { status: "Expired" },
        { status: { $in: ["Approved", "Rented"] }, expiresAt: { $lte: new Date() } },
      ],
    });
    const unavailableProperties = await Property.countDocuments({
      landlord: landlordId,
      status: "Approved",
      isAvailable: false,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    });

    res.status(200).json({
      success: true,
      stats: {
        totalProperties,
        availableProperties,
        pendingProperties,
        rentedProperties,
        expiredProperties,
        unavailableProperties,
      },
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to retrieve dashboard statistics",
    });
  }
};

const setPropertyAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { availability } = req.body || {};
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid property ID." });
    }
    if (!["available", "unavailable", "rented"].includes(availability)) {
      return res.status(400).json({
        message: "Availability must be available, unavailable, or rented.",
      });
    }

    const property = await Property.findOne({ _id: id, landlord: req.user._id });
    if (!property) return res.status(404).json({ message: "Property not found." });
    const now = new Date();
    if (!["Approved", "Rented"].includes(property.status)) {
      return res.status(409).json({
        message: "Only approved listings can change availability.",
      });
    }
    if (property.status === "Rented" && availability !== "available") {
      return res.status(409).json({
        message: "A rented listing can only be marked available again.",
      });
    }
    if (property.expiresAt && property.expiresAt <= now) {
      return res.status(409).json({
        message: "This listing has expired. Renew it before changing availability.",
      });
    }

    if (
      (availability === "available" &&
        property.status === "Approved" &&
        property.isAvailable) ||
      (availability === "unavailable" &&
        property.status === "Approved" &&
        !property.isAvailable) ||
      (availability === "rented" && property.status === "Rented")
    ) {
      return res.status(200).json({
        message: "Property availability is already up to date.",
        property,
      });
    }

    const previousStatus = property.status;
    let action;
    let historyStatus;
    if (availability === "rented") {
      property.status = "Rented";
      property.isAvailable = false;
      property.rentedAt = now;
      property.unavailableAt = null;
      action = "PROPERTY_MARKED_RENTED";
      historyStatus = "Rented";
    } else if (availability === "unavailable") {
      property.status = "Approved";
      property.isAvailable = false;
      property.unavailableAt = now;
      property.rentedAt = null;
      action = "PROPERTY_MARKED_UNAVAILABLE";
      historyStatus = "Unavailable";
    } else {
      property.status = "Approved";
      property.isAvailable = true;
      property.unavailableAt = null;
      property.rentedAt = null;
      action = previousStatus === "Rented"
        ? "PROPERTY_REACTIVATED"
        : "PROPERTY_MARKED_AVAILABLE";
      historyStatus = "Approved";
    }

    appendPropertyStatusHistory(property, {
      status: historyStatus,
      actor: req.user._id,
      note: `Landlord marked the listing ${availability}.`,
      at: now,
    });
    await property.save();

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action,
      entityType: "Property",
      entityId: property._id,
      description: `Landlord marked a listing ${availability}.`,
      metadata: {
        status: property.status,
        previousStatus,
        changedFields: ["status", "isAvailable"],
      },
    });

    let warning;
    try {
      await createNotification({
        recipient: property.landlord,
        type: "PROPERTY_STATUS_CHANGED",
        title: "Property availability updated",
        message: `${property.title} is now marked ${availability}.`.slice(0, 500),
        relatedProperty: property._id,
        deduplicationKey: `property-status-change:${property._id}:${now.getTime()}`,
        targetUrl: "/landlord/dashboard",
      });
    } catch (error) {
      console.error("Property availability notification error:", error);
      warning = "Availability changed, but its notification could not be saved.";
    }

    return res.status(200).json({
      message: `Property marked ${availability}.`,
      property,
      warning,
    });
  } catch (error) {
    console.error("Property availability update error:", error);
    return res.status(500).json({ message: "Unable to update property availability." });
  }
};

const renewProperty = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid property ID." });
    }

    const property = await Property.findOne({ _id: id, landlord: req.user._id });
    if (!property) return res.status(404).json({ message: "Property not found." });
    const alreadyExpired =
      property.status === "Expired" ||
      (["Approved", "Rented"].includes(property.status) &&
        property.expiresAt &&
        property.expiresAt <= new Date());
    if (!alreadyExpired) {
      return res.status(409).json({ message: "Only expired listings can be renewed." });
    }

    const now = new Date();
    property.status = "Approved";
    property.isAvailable = true;
    property.publishedAt = property.publishedAt || now;
    property.expiresAt = getListingExpiry(now);
    property.lastRenewedAt = now;
    property.expiredAt = null;
    property.unavailableAt = null;
    property.rentedAt = null;
    appendPropertyStatusHistory(property, {
      status: "Approved",
      actor: req.user._id,
      note: "Landlord renewed the listing.",
      at: now,
    });
    await property.save();

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: "PROPERTY_RENEWED",
      entityType: "Property",
      entityId: property._id,
      description: "Landlord renewed an expired property listing.",
      metadata: { status: "Approved", previousStatus: "Expired" },
    });

    let warning;
    try {
      await createNotification({
        recipient: property.landlord,
        type: "PROPERTY_RENEWED",
        title: "Property listing renewed",
        message: `${property.title} is active until ${property.expiresAt.toLocaleDateString("en-LK", { timeZone: "Asia/Colombo" })}.`.slice(0, 500),
        relatedProperty: property._id,
        deduplicationKey: `property-renewed:${property._id}:${property.expiresAt.getTime()}`,
        targetUrl: "/landlord/dashboard",
      });
    } catch (error) {
      console.error("Property renewal notification error:", error);
      warning = "Listing renewed, but its notification could not be saved.";
    }
    try {
      await processApprovedProperty(property);
    } catch (error) {
      console.error("Renewed property saved-search alert error:", error);
    }

    return res.status(200).json({
      message: "Property listing renewed successfully.",
      property,
      warning,
    });
  } catch (error) {
    console.error("Property renewal error:", error);
    return res.status(500).json({ message: "Unable to renew property listing." });
  }
};

module.exports = {
  createProperty,
  getMyProperties,
  getPropertyById,
  updateProperty,
  deleteProperty,
  getDashboardStats,
  setPropertyAvailability,
  renewProperty,
};