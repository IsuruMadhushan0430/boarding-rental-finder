const mongoose = require("mongoose");
const Property = require("../models/Property");
const PropertyView = require("../models/PropertyView");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");
const {
  createVisitorKey,
  getDedupeBucket,
  isWithinUniqueViewWindow,
} = require("../utils/propertyViewTracking");

const isValidObjectId = (id) =>
  /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);

const trackPropertyView = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { visitorId, source } = req.body || {};
    if (!isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Invalid property ID." });
    }
    if (
      visitorId !== undefined &&
      (typeof visitorId !== "string" ||
        visitorId.length < 16 ||
        visitorId.length > 128 ||
        !/^[A-Za-z0-9._~-]+$/.test(visitorId))
    ) {
      return res.status(400).json({ message: "Invalid visitor identifier." });
    }
    if (
      source !== undefined &&
      !["direct", "search", "saved", "alert", "other"].includes(source)
    ) {
      return res.status(400).json({ message: "Invalid view source." });
    }

    const property = await Property.findOne(
      buildAvailablePropertyFilter({ _id: propertyId })
    ).select("_id landlord");
    if (!property) {
      return res.status(404).json({ message: "Property not found or unavailable." });
    }
    if (req.user && String(property.landlord) === String(req.user._id)) {
      return res.status(202).json({ tracked: false });
    }
    if (!req.user && !visitorId) {
      return res.status(400).json({ message: "A visitor identifier is required." });
    }

    const visitorKey = createVisitorKey(req.user?._id, visitorId);
    const now = new Date();
    const recentUniqueView = await PropertyView.findOne({
      property: property._id,
      visitorKey,
      isUnique: true,
    })
      .select("viewedAt")
      .sort({ viewedAt: -1 });

    let isUnique = !isWithinUniqueViewWindow(recentUniqueView?.viewedAt, now);
    const view = {
      property: property._id,
      visitorKey,
      dedupeBucket: getDedupeBucket(now),
      isUnique,
      source: source || "other",
      viewedAt: now,
    };

    try {
      await PropertyView.create(view);
    } catch (error) {
      if (error.code !== 11000 || !isUnique) throw error;
      isUnique = false;
      await PropertyView.create({ ...view, isUnique: false });
    }

    return res.status(202).json({ tracked: true });
  } catch (error) {
    console.error("Property view tracking error:", error);
    return res.status(500).json({ message: "Unable to record property view." });
  }
};

module.exports = { trackPropertyView };
