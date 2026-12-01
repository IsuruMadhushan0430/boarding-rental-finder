const mongoose = require("mongoose");
const Property = require("../models/Property");
const PropertyView = require("../models/PropertyView");
const Inquiry = require("../models/Inquiry");
const SavedProperty = require("../models/SavedProperty");
const Appointment = require("../models/Appointment");
const User = require("../models/User");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");

const PERIOD_DAYS = { "7d": 7, "30d": 30, "90d": 90 };

const parseAnalyticsPeriod = (value) => {
  const period = value || "30d";
  if (period !== "all" && !Object.hasOwn(PERIOD_DAYS, period)) {
    const error = new Error("Period must be 7d, 30d, 90d, or all.");
    error.statusCode = 400;
    throw error;
  }
  const now = new Date();
  return {
    period,
    now,
    startAt:
      period === "all"
        ? null
        : new Date(now.getTime() - PERIOD_DAYS[period] * 24 * 60 * 60 * 1000),
  };
};

const eventRangeMatch = (field, range) => {
  if (!range.startAt) return {};
  return { [field]: { $gte: range.startAt, $lte: range.now } };
};

const lookupPipeline = (range, dateField, accumulators) => [
  {
    $match: {
      $expr: { $eq: ["$property", "$$propertyId"] },
      ...eventRangeMatch(dateField, range),
    },
  },
  { $group: { _id: null, ...accumulators } },
];

const metricLookup = (from, pipeline, as) => ({
  $lookup: {
    from,
    let: { propertyId: "$_id" },
    pipeline,
    as,
  },
});

const propertyMetricsPipeline = (landlordId, range, propertyId) => {
  const match = { landlord: new mongoose.Types.ObjectId(String(landlordId)) };
  if (propertyId) match._id = new mongoose.Types.ObjectId(String(propertyId));

  return [
    { $match: match },
    metricLookup(
      PropertyView.collection.name,
      lookupPipeline(range, "viewedAt", {
        totalViews: { $sum: 1 },
        uniqueViews: { $sum: { $cond: ["$isUnique", 1, 0] } },
      }),
      "viewMetrics"
    ),
    metricLookup(
      Inquiry.collection.name,
      lookupPipeline(range, "createdAt", {
        totalInquiries: { $sum: 1 },
      }),
      "inquiryMetrics"
    ),
    metricLookup(
      SavedProperty.collection.name,
      lookupPipeline(range, "createdAt", {
        totalSaves: { $sum: 1 },
      }),
      "saveMetrics"
    ),
    metricLookup(
      Appointment.collection.name,
      lookupPipeline(range, "createdAt", {
        appointmentRequests: { $sum: 1 },
        acceptedAppointments: {
          $sum: {
            $cond: [{ $in: ["$status", ["accepted", "confirmed", "completed"]] }, 1, 0],
          },
        },
        completedAppointments: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
      }),
      "appointmentMetrics"
    ),
    {
      $addFields: {
        totalViews: { $ifNull: [{ $arrayElemAt: ["$viewMetrics.totalViews", 0] }, 0] },
        uniqueViews: { $ifNull: [{ $arrayElemAt: ["$viewMetrics.uniqueViews", 0] }, 0] },
        totalInquiries: { $ifNull: [{ $arrayElemAt: ["$inquiryMetrics.totalInquiries", 0] }, 0] },
        totalSaves: { $ifNull: [{ $arrayElemAt: ["$saveMetrics.totalSaves", 0] }, 0] },
        appointmentRequests: {
          $ifNull: [{ $arrayElemAt: ["$appointmentMetrics.appointmentRequests", 0] }, 0],
        },
        acceptedAppointments: {
          $ifNull: [{ $arrayElemAt: ["$appointmentMetrics.acceptedAppointments", 0] }, 0],
        },
        completedAppointments: {
          $ifNull: [{ $arrayElemAt: ["$appointmentMetrics.completedAppointments", 0] }, 0],
        },
        isActiveListing: {
          $and: [
            { $eq: ["$status", "Approved"] },
            { $eq: ["$isAvailable", true] },
            {
              $or: [
                { $eq: [{ $ifNull: ["$expiresAt", null] }, null] },
                { $gt: ["$expiresAt", range.now] },
              ],
            },
          ],
        },
        effectiveStatus: {
          $switch: {
            branches: [
              { case: { $eq: ["$status", "Expired"] }, then: "Expired" },
              {
                case: {
                  $and: [
                    { $in: ["$status", ["Approved", "Rented"]] },
                    { $ne: ["$expiresAt", null] },
                    { $lte: ["$expiresAt", range.now] },
                  ],
                },
                then: "Expired",
              },
              {
                case: {
                  $and: [
                    { $eq: ["$status", "Approved"] },
                    { $eq: ["$isAvailable", false] },
                  ],
                },
                then: "Unavailable",
              },
            ],
            default: "$status",
          },
        },
      },
    },
  ];
};

const getLandlordOverview = async (landlordId, range) => {
  const [result] = await Property.aggregate([
    ...propertyMetricsPipeline(landlordId, range),
    {
      $group: {
        _id: null,
        totalProperties: { $sum: 1 },
        availableProperties: { $sum: { $cond: ["$isActiveListing", 1, 0] } },
        pendingProperties: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } },
        rentedProperties: { $sum: { $cond: [{ $eq: ["$status", "Rented"] }, 1, 0] } },
        expiredProperties: { $sum: { $cond: [{ $eq: ["$effectiveStatus", "Expired"] }, 1, 0] } },
        unavailableProperties: { $sum: { $cond: [{ $eq: ["$effectiveStatus", "Unavailable"] }, 1, 0] } },
        totalViews: { $sum: "$totalViews" },
        uniqueViews: { $sum: "$uniqueViews" },
        totalInquiries: { $sum: "$totalInquiries" },
        totalSaves: { $sum: "$totalSaves" },
        appointmentRequests: { $sum: "$appointmentRequests" },
        acceptedAppointments: { $sum: "$acceptedAppointments" },
        completedAppointments: { $sum: "$completedAppointments" },
      },
    },
    { $project: { _id: 0 } },
  ]);
  return result || {
    totalProperties: 0,
    availableProperties: 0,
    pendingProperties: 0,
    rentedProperties: 0,
    expiredProperties: 0,
    unavailableProperties: 0,
    totalViews: 0,
    uniqueViews: 0,
    totalInquiries: 0,
    totalSaves: 0,
    appointmentRequests: 0,
    acceptedAppointments: 0,
    completedAppointments: 0,
  };
};

const propertyProjection = {
  _id: 1,
  title: 1,
  price: 1,
  location: 1,
  propertyType: 1,
  roomType: 1,
  images: 1,
  status: 1,
  isAvailable: 1,
  publishedAt: 1,
  expiresAt: 1,
  lastRenewedAt: 1,
  expiredAt: 1,
  unavailableAt: 1,
  rentedAt: 1,
  effectiveStatus: 1,
  isActiveListing: 1,
  totalViews: 1,
  uniqueViews: 1,
  totalInquiries: 1,
  totalSaves: 1,
  appointmentRequests: 1,
  acceptedAppointments: 1,
  completedAppointments: 1,
};

const getLandlordProperties = async (landlordId, range, page, limit) => {
  const [result] = await Property.aggregate([
    ...propertyMetricsPipeline(landlordId, range),
    {
      $facet: {
        properties: [
          { $sort: { createdAt: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $project: propertyProjection },
        ],
        metadata: [{ $count: "total" }],
      },
    },
  ]);
  const total = result?.metadata?.[0]?.total || 0;
  return {
    properties: result?.properties || [],
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
};

const getLandlordPropertyAnalytics = async (landlordId, propertyId, range) => {
  const [property] = await Property.aggregate([
    ...propertyMetricsPipeline(landlordId, range, propertyId),
    { $project: propertyProjection },
  ]);
  return property || null;
};

const aggregateTrend = async (Model, propertyIds, range, dateField, valueFields = {}) => {
  const match = { ...eventRangeMatch(dateField, range) };
  if (propertyIds) match.property = { $in: propertyIds };
  const group = {
    _id: {
      $dateToString: {
        format: "%Y-%m-%d",
        date: `$${dateField}`,
        timezone: "Asia/Colombo",
      },
    },
    count: { $sum: 1 },
  };
  for (const [field, expression] of Object.entries(valueFields)) {
    group[field] = expression;
  }
  return Model.aggregate([
    { $match: match },
    { $group: group },
    { $sort: { _id: 1 } },
  ]);
};

const getMergedTrends = async (propertyIds, range) => {
  if (propertyIds && !propertyIds.length) return [];
  const [views, inquiries, saves, appointments] = await Promise.all([
    aggregateTrend(PropertyView, propertyIds, range, "viewedAt", {
      uniqueViews: { $sum: { $cond: ["$isUnique", 1, 0] } },
    }),
    aggregateTrend(Inquiry, propertyIds, range, "createdAt"),
    aggregateTrend(SavedProperty, propertyIds, range, "createdAt"),
    aggregateTrend(Appointment, propertyIds, range, "createdAt"),
  ]);
  const byDate = new Map();
  const add = (rows, key, valueField = "count") => {
    for (const row of rows) {
      const current = byDate.get(row._id) || {
        date: row._id,
        views: 0,
        uniqueViews: 0,
        inquiries: 0,
        saves: 0,
        appointments: 0,
      };
      current[key] = row[valueField] || 0;
      byDate.set(row._id, current);
    }
  };
  add(views, "views");
  add(views, "uniqueViews", "uniqueViews");
  add(inquiries, "inquiries");
  add(saves, "saves");
  add(appointments, "appointments");
  return [...byDate.values()].sort((left, right) => left.date.localeCompare(right.date));
};

const getLandlordTrends = async (landlordId, range, propertyId) => {
  let propertyIds;
  if (propertyId) {
    const id = new mongoose.Types.ObjectId(String(propertyId));
    const isOwned = await Property.exists({ _id: id, landlord: landlordId });
    if (!isOwned) return null;
    propertyIds = [id];
  } else {
    propertyIds = await Property.distinct("_id", { landlord: landlordId });
  }
  return getMergedTrends(propertyIds, range);
};

const getAdminOverview = async (range) => {
  const availableFilter = buildAvailablePropertyFilter({}, range.now);
  const interactionMatch = eventRangeMatch("createdAt", range);
  const viewMatch = eventRangeMatch("viewedAt", range);
  const [
    totalProperties,
    pendingProperties,
    approvedProperties,
    rejectedProperties,
    rentedProperties,
    expiredProperties,
    unavailableProperties,
    availableProperties,
    totalUsers,
    seekers,
    landlords,
    verifiedLandlords,
    totalInquiries,
    totalAppointments,
    viewTotals,
  ] = await Promise.all([
    Property.countDocuments(),
    Property.countDocuments({ status: "Pending" }),
    Property.countDocuments({ status: "Approved" }),
    Property.countDocuments({ status: "Rejected" }),
    Property.countDocuments({ status: "Rented" }),
    Property.countDocuments({
      $or: [
        { status: "Expired" },
        {
          status: { $in: ["Approved", "Rented"] },
          expiresAt: { $lte: range.now },
        },
      ],
    }),
    Property.countDocuments({
      status: "Approved",
      isAvailable: false,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: range.now } }],
    }),
    Property.countDocuments(availableFilter),
    User.countDocuments(),
    User.countDocuments({ role: "seeker" }),
    User.countDocuments({ role: "landlord" }),
    User.countDocuments({ role: "landlord", landlordVerificationStatus: "verified" }),
    Inquiry.countDocuments(interactionMatch),
    Appointment.countDocuments(interactionMatch),
    PropertyView.aggregate([
      { $match: viewMatch },
      {
        $group: {
          _id: null,
          totalViews: { $sum: 1 },
          uniqueViews: { $sum: { $cond: ["$isUnique", 1, 0] } },
        },
      },
    ]),
  ]);

  const [userTrend, listingTrend, inquiryTrend, appointmentTrend, viewTrend] =
    await Promise.all([
      aggregateTrend(User, null, range, "createdAt"),
      aggregateTrend(Property, null, range, "createdAt"),
      aggregateTrend(Inquiry, null, range, "createdAt"),
      aggregateTrend(Appointment, null, range, "createdAt"),
      aggregateTrend(PropertyView, null, range, "viewedAt", {
        uniqueViews: { $sum: { $cond: ["$isUnique", 1, 0] } },
      }),
    ]);

  const trends = new Map();
  const addTrend = (rows, key, valueField = "count") => {
    for (const row of rows) {
      const current = trends.get(row._id) || {
        date: row._id,
        users: 0,
        listings: 0,
        inquiries: 0,
        appointments: 0,
        views: 0,
        uniqueViews: 0,
      };
      current[key] = row[valueField] || 0;
      trends.set(row._id, current);
    }
  };
  addTrend(userTrend, "users");
  addTrend(listingTrend, "listings");
  addTrend(inquiryTrend, "inquiries");
  addTrend(appointmentTrend, "appointments");
  addTrend(viewTrend, "views");
  addTrend(viewTrend, "uniqueViews", "uniqueViews");

  return {
    totals: {
      totalProperties,
      availableProperties,
      pendingProperties,
      approvedProperties,
      rejectedProperties,
      rentedProperties,
      expiredProperties,
      unavailableProperties,
      totalUsers,
      seekers,
      landlords,
      verifiedLandlords,
      totalInquiries,
      totalAppointments,
      totalViews: viewTotals[0]?.totalViews || 0,
      uniqueViews: viewTotals[0]?.uniqueViews || 0,
    },
    trends: [...trends.values()].sort((left, right) => left.date.localeCompare(right.date)),
  };
};

const getAdminListingBreakdown = async (range) => {
  const now = range?.now || new Date();
  const statusExpression = {
    $switch: {
      branches: [
        { case: { $eq: ["$status", "Expired"] }, then: "Expired" },
        {
          case: {
            $and: [
              { $in: ["$status", ["Approved", "Rented"]] },
              { $ne: ["$expiresAt", null] },
              { $lte: ["$expiresAt", now] },
            ],
          },
          then: "Expired",
        },
        {
          case: {
            $and: [
              { $eq: ["$status", "Approved"] },
              { $eq: ["$isAvailable", false] },
            ],
          },
          then: "Unavailable",
        },
      ],
      default: "$status",
    },
  };
  const [byStatus, byType, byDistrict, topViewed] = await Promise.all([
    Property.aggregate([
      { $addFields: { effectiveStatus: statusExpression } },
      { $group: { _id: "$effectiveStatus", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Property.aggregate([
      { $group: { _id: "$propertyType", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    Property.aggregate([
      { $group: { _id: "$location.district", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 10 },
    ]),
    PropertyView.aggregate([
      { $match: eventRangeMatch("viewedAt", range || { startAt: null, now }) },
      {
        $group: {
          _id: "$property",
          views: { $sum: 1 },
          uniqueViews: { $sum: { $cond: ["$isUnique", 1, 0] } },
        },
      },
      { $sort: { views: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: Property.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "property",
        },
      },
      { $unwind: "$property" },
      {
        $project: {
          _id: "$property._id",
          title: "$property.title",
          status: "$property.status",
          city: "$property.location.city",
          district: "$property.location.district",
          views: 1,
          uniqueViews: 1,
        },
      },
    ]),
  ]);
  return { byStatus, byType, byDistrict, topViewed };
};

module.exports = {
  parseAnalyticsPeriod,
  getLandlordOverview,
  getLandlordProperties,
  getLandlordPropertyAnalytics,
  getLandlordTrends,
  getAdminOverview,
  getAdminListingBreakdown,
};
