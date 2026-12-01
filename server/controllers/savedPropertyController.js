const mongoose = require("mongoose");
const Property = require("../models/Property");
const SavedProperty = require("../models/SavedProperty");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");

const isValidObjectId = (id) =>
  /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);

const populatedSavedProperties = (seekerId) =>
  SavedProperty.find({ seeker: seekerId })
    .select("-seeker -__v")
    .sort({ createdAt: -1 })
    .populate({
      path: "property",
      match: buildAvailablePropertyFilter(),
      select:
        "title price location propertyType roomType facilities images availableRooms genderPreference isAvailable landlord",
      populate: [
        { path: "images", select: "_id filename contentType size" },
        { path: "landlord", select: "name landlordVerificationStatus" },
      ],
    });

const getSavedProperties = async (req, res) => {
  try {
    const savedProperties = await populatedSavedProperties(req.user._id);

    res.status(200).json({ savedProperties });
  } catch (error) {
    console.error("Saved properties retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve saved properties." });
  }
};

const getSavedPropertyStatus = async (req, res) => {
  try {
    const { propertyId } = req.params;

    if (!isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Invalid property ID." });
    }

    const isSaved = await SavedProperty.exists({
      seeker: req.user._id,
      property: propertyId,
    });

    res.status(200).json({ isSaved: Boolean(isSaved) });
  } catch (error) {
    console.error("Saved property status error:", error);
    res.status(500).json({ message: "Unable to check saved property status." });
  }
};

const saveProperty = async (req, res) => {
  try {
    const { propertyId } = req.params;

    if (!isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Invalid property ID." });
    }

    const property = await Property.findOne(
      buildAvailablePropertyFilter({ _id: propertyId })
    ).select("_id");

    if (!property) {
      return res.status(404).json({
        message: "Property not found or no longer available.",
      });
    }

    const existing = await SavedProperty.findOne({
      seeker: req.user._id,
      property: property._id,
    });

    if (existing) {
      return res.status(200).json({
        message: "Property is already saved.",
        isSaved: true,
      });
    }

    await SavedProperty.create({
      seeker: req.user._id,
      property: property._id,
    });

    res.status(201).json({
      message: "Property saved successfully.",
      isSaved: true,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(200).json({
        message: "Property is already saved.",
        isSaved: true,
      });
    }

    console.error("Save property error:", error);
    res.status(500).json({ message: "Unable to save property." });
  }
};

const removeSavedProperty = async (req, res) => {
  try {
    const { propertyId } = req.params;

    if (!isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Invalid property ID." });
    }

    await SavedProperty.findOneAndDelete({
      seeker: req.user._id,
      property: propertyId,
    });

    res.status(200).json({
      message: "Property removed from saved properties.",
      isSaved: false,
    });
  } catch (error) {
    console.error("Remove saved property error:", error);
    res.status(500).json({ message: "Unable to remove saved property." });
  }
};

module.exports = {
  getSavedProperties,
  getSavedPropertyStatus,
  saveProperty,
  removeSavedProperty,
};
