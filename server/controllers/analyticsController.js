const mongoose = require("mongoose");
const analyticsService = require("../services/analyticsService");

const isValidObjectId = (id) =>
  /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);

const getRange = (req, res) => {
  try {
    return analyticsService.parseAnalyticsPeriod(req.query.period);
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
    return null;
  }
};

const validatePagination = (req, res) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    res.status(400).json({ message: "Invalid pagination values." });
    return null;
  }
  return { page, limit };
};

const handleError = (res, error, context) => {
  console.error(`${context}:`, error);
  return res.status(error.statusCode || 500).json({
    message: error.statusCode ? error.message : "Unable to retrieve analytics.",
  });
};

const getLandlordOverview = async (req, res) => {
  const range = getRange(req, res);
  if (!range) return;
  try {
    const [totals, trends] = await Promise.all([
      analyticsService.getLandlordOverview(req.user._id, range),
      analyticsService.getLandlordTrends(req.user._id, range),
    ]);
    return res.status(200).json({ period: range.period, totals, trends });
  } catch (error) {
    return handleError(res, error, "Landlord overview analytics error");
  }
};

const getLandlordProperties = async (req, res) => {
  const range = getRange(req, res);
  const pagination = validatePagination(req, res);
  if (!range || !pagination) return;
  try {
    const result = await analyticsService.getLandlordProperties(
      req.user._id,
      range,
      pagination.page,
      pagination.limit
    );
    return res.status(200).json({ period: range.period, ...result });
  } catch (error) {
    return handleError(res, error, "Landlord property analytics error");
  }
};

const getLandlordPropertyAnalytics = async (req, res) => {
  const { propertyId } = req.params;
  if (!isValidObjectId(propertyId)) {
    return res.status(400).json({ message: "Invalid property ID." });
  }
  const range = getRange(req, res);
  if (!range) return;
  try {
    const [property, trends] = await Promise.all([
      analyticsService.getLandlordPropertyAnalytics(
        req.user._id,
        propertyId,
        range
      ),
      analyticsService.getLandlordTrends(req.user._id, range, propertyId),
    ]);
    if (!property) return res.status(404).json({ message: "Property not found." });
    return res.status(200).json({ period: range.period, property, trends });
  } catch (error) {
    return handleError(res, error, "Single property analytics error");
  }
};

const getLandlordTrends = async (req, res) => {
  const range = getRange(req, res);
  if (!range) return;
  if (req.query.propertyId && !isValidObjectId(req.query.propertyId)) {
    return res.status(400).json({ message: "Invalid property ID." });
  }
  try {
    const trends = await analyticsService.getLandlordTrends(
      req.user._id,
      range,
      req.query.propertyId
    );
    if (!trends) return res.status(404).json({ message: "Property not found." });
    return res.status(200).json({ period: range.period, trends });
  } catch (error) {
    return handleError(res, error, "Landlord trend analytics error");
  }
};

const getAdminOverview = async (req, res) => {
  const range = getRange(req, res);
  if (!range) return;
  try {
    const analytics = await analyticsService.getAdminOverview(range);
    return res.status(200).json({ period: range.period, ...analytics });
  } catch (error) {
    return handleError(res, error, "Admin overview analytics error");
  }
};

const getAdminListingBreakdown = async (req, res) => {
  const range = getRange(req, res);
  if (!range) return;
  try {
    const breakdown = await analyticsService.getAdminListingBreakdown(range);
    return res.status(200).json(breakdown);
  } catch (error) {
    return handleError(res, error, "Admin listing breakdown error");
  }
};

module.exports = {
  getLandlordOverview,
  getLandlordProperties,
  getLandlordPropertyAnalytics,
  getLandlordTrends,
  getAdminOverview,
  getAdminListingBreakdown,
};
