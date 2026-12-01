const Property = require("../models/Property");
const PropertyView = require("../models/PropertyView");
const SavedProperty = require("../models/SavedProperty");
const Inquiry = require("../models/Inquiry");
const User = require("../models/User");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");
const { buildPropertySearchFilter, escapeRegex } = require("../utils/propertySearchFilters");

const publicPropertyPopulation = [
  { path: "images", select: "_id filename contentType size" },
  { path: "landlord", select: "name landlordVerificationStatus" },
];

const getSearchFilter = async (filters) => {
  const searchFilters = { ...filters };
  if (searchFilters.verifiedLandlordOnly) {
    const landlords = await User.find({
      role: "landlord",
      landlordVerificationStatus: "verified",
    }).select("_id").lean();
    searchFilters.verifiedLandlordIds = landlords.map(({ _id }) => _id);
  }
  return buildPropertySearchFilter(searchFilters);
};

const makePagination = (totalProperties, page, limit) => ({
  totalProperties,
  currentPage: page,
  totalPages: Math.ceil(totalProperties / limit),
  pageLimit: limit,
});

const populateProperties = (properties) =>
  Property.populate(properties, publicPropertyPopulation);

const buildEngagementStages = () => [
  {
    $lookup: {
      from: PropertyView.collection.name,
      let: { propertyId: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$property", "$$propertyId"] } } },
        { $count: "count" },
      ],
      as: "_views",
    },
  },
  {
    $lookup: {
      from: SavedProperty.collection.name,
      let: { propertyId: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$property", "$$propertyId"] } } },
        { $count: "count" },
      ],
      as: "_saves",
    },
  },
  {
    $lookup: {
      from: Inquiry.collection.name,
      let: { propertyId: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$property", "$$propertyId"] } } },
        { $count: "count" },
      ],
      as: "_inquiries",
    },
  },
  {
    $addFields: {
      _viewCount: { $ifNull: [{ $arrayElemAt: ["$_views.count", 0] }, 0] },
      _saveCount: { $ifNull: [{ $arrayElemAt: ["$_saves.count", 0] }, 0] },
      _inquiryCount: { $ifNull: [{ $arrayElemAt: ["$_inquiries.count", 0] }, 0] },
    },
  },
];

const withSearchRelevance = (search) => [
  {
    $addFields: {
      _relevance: {
        $add: [
          {
            $cond: [
              { $eq: [{ $toLower: "$title" }, search.toLowerCase()] },
              4,
              0,
            ],
          },
          {
            $cond: [
              {
                $regexMatch: {
                  input: { $ifNull: ["$title", ""] },
                  regex: escapeRegex(search),
                  options: "i",
                },
              },
              2,
              0,
            ],
          },
          {
            $cond: [
              {
                $regexMatch: {
                  input: { $ifNull: ["$location.city", ""] },
                  regex: escapeRegex(search),
                  options: "i",
                },
              },
              1,
              0,
            ],
          },
        ],
      },
    },
  },
];

const aggregatePage = async (pipeline, page, limit) => {
  const [result] = await Property.aggregate([
    ...pipeline,
    {
      $facet: {
        metadata: [{ $count: "totalProperties" }],
        properties: [{ $skip: (page - 1) * limit }, { $limit: limit }],
      },
    },
  ]);
  const properties = await populateProperties(result?.properties || []);
  return {
    properties,
    pagination: makePagination(result?.metadata?.[0]?.totalProperties || 0, page, limit),
  };
};

const getPublicProperties = async ({ filters, page, limit, sort }) => {
  const filter = await getSearchFilter(filters);

  if (sort === "most_viewed" || sort === "most_popular") {
    const engagement = buildEngagementStages();
    const sortStage = sort === "most_viewed"
      ? { _viewCount: -1, createdAt: -1 }
      : { _engagement: -1, createdAt: -1 };
    if (sort === "most_popular") {
      engagement.push({
        $addFields: {
          _engagement: { $add: ["$_viewCount", "$_saveCount", "$_inquiryCount"] },
        },
      });
    }
    return aggregatePage(
      [{ $match: filter }, ...engagement, { $sort: sortStage }, { $project: {
        _views: 0, _saves: 0, _inquiries: 0, _viewCount: 0, _saveCount: 0,
        _inquiryCount: 0, _engagement: 0,
      } }],
      page,
      limit
    );
  }

  if (sort === "relevance" && filters.search) {
    return aggregatePage(
      [
        { $match: filter },
        ...withSearchRelevance(filters.search),
        { $sort: { _relevance: -1, createdAt: -1 } },
        { $project: { _relevance: 0 } },
      ],
      page,
      limit
    );
  }

  const sortOptions = {
    relevance: { createdAt: -1 },
    newest: { createdAt: -1 },
    price_asc: { price: 1, createdAt: -1 },
    price_desc: { price: -1, createdAt: -1 },
  };
  const [properties, totalProperties] = await Promise.all([
    Property.find(filter)
      .select("-__v")
      .populate(publicPropertyPopulation)
      .sort(sortOptions[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Property.countDocuments(filter),
  ]);

  return { properties, pagination: makePagination(totalProperties, page, limit) };
};

const getNearbyProperties = async ({ filters, center, radiusKm, page, limit }) => {
  const filter = await getSearchFilter(filters);
  const pipeline = [
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [center.lng, center.lat],
        },
        key: "location.point",
        distanceField: "distanceMeters",
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: filter,
      },
    },
    { $sort: { distanceMeters: 1 } },
    { $project: { __v: 0 } },
  ];
  const result = await aggregatePage(pipeline, page, limit);
  result.properties = result.properties.map((property) => ({
    ...property,
    distanceKm: Number((property.distanceMeters / 1000).toFixed(1)),
  }));
  return result;
};

const getPublicLocations = async () => {
  const filter = buildAvailablePropertyFilter();
  const [cities, districts] = await Promise.all([
    Property.aggregate([
      { $match: filter },
      { $group: { _id: "$location.city", count: { $sum: 1 } } },
      { $match: { _id: { $type: "string", $ne: "" } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    Property.aggregate([
      { $match: filter },
      { $group: { _id: "$location.district", count: { $sum: 1 } } },
      { $match: { _id: { $type: "string", $ne: "" } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
  ]);
  return { cities, districts };
};

const backfillPropertyGeoPoints = async () => {
  const cursor = Property.find({
    "location.point": { $exists: false },
    "location.coordinates.lat": { $type: "number", $gte: -90, $lte: 90 },
    "location.coordinates.lng": { $type: "number", $gte: -180, $lte: 180 },
  }).select("_id location.coordinates").lean().cursor();

  let operations = [];
  for await (const property of cursor) {
    const { lat, lng } = property.location.coordinates;
    operations.push({
      updateOne: {
        filter: { _id: property._id, "location.point": { $exists: false } },
        update: { $set: { "location.point": { type: "Point", coordinates: [lng, lat] } } },
      },
    });
    if (operations.length === 500) {
      await Property.bulkWrite(operations, { ordered: false });
      operations = [];
    }
  }
  if (operations.length) await Property.bulkWrite(operations, { ordered: false });
};

const getSimilarProperties = async (propertyId) => {
  const current = await Property.findOne(buildAvailablePropertyFilter({ _id: propertyId }))
    .select("propertyType roomType price facilities location.city location.district")
    .lean();
  if (!current) return null;

  const candidates = await Property.find(buildAvailablePropertyFilter({
    _id: { $ne: current._id },
    $or: [
      { propertyType: current.propertyType },
      { roomType: current.roomType },
      { "location.district": current.location.district },
      { "location.city": current.location.city },
      { facilities: { $in: current.facilities || [] } },
    ],
  }))
    .select("-__v")
    .populate(publicPropertyPopulation)
    .limit(40)
    .lean();

  const scored = candidates.map((property) => {
    const reasons = [];
    let score = 0;
    if (property.propertyType === current.propertyType) {
      score += 3;
      reasons.push("Same property type");
    }
    if (property.roomType === current.roomType) {
      score += 2;
      reasons.push("Same room type");
    }
    if (property.location?.district === current.location?.district) {
      score += 2;
      reasons.push("Same district");
    } else if (property.location?.city === current.location?.city) {
      score += 1;
      reasons.push("Same city");
    }
    const sharedFacilities = (property.facilities || [])
      .filter((facility) => current.facilities?.includes(facility));
    score += Math.min(sharedFacilities.length, 3);
    if (sharedFacilities.length) reasons.push(`${sharedFacilities.length} shared facilities`);
    const priceRatio = Math.abs(property.price - current.price) / Math.max(current.price, 1);
    if (priceRatio <= 0.2) {
      score += 2;
      reasons.push("Similar monthly price");
    }
    return { property, score, reasons };
  }).sort((a, b) => b.score - a.score || b.property.createdAt - a.property.createdAt)
    .slice(0, 6);

  return scored.map(({ property, reasons }) => ({ ...property, matchReasons: reasons }));
};

module.exports = {
  getPublicProperties,
  getNearbyProperties,
  getPublicLocations,
  getSimilarProperties,
  backfillPropertyGeoPoints,
};
