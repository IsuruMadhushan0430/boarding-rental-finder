const Property = require("../models/Property");
const PropertyView = require("../models/PropertyView");
const SavedProperty = require("../models/SavedProperty");
const SavedSearch = require("../models/SavedSearch");
const Inquiry = require("../models/Inquiry");
const DiscoveryPreference = require("../models/DiscoveryPreference");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");
const { createVisitorKey } = require("../utils/propertyViewTracking");

const population = [
  { path: "images", select: "_id filename contentType size" },
  { path: "landlord", select: "name landlordVerificationStatus" },
];

const contentMatches = (candidate, source) => {
  if (!candidate || !source) return false;
  return Boolean(
    (candidate.propertyType && candidate.propertyType === source.propertyType) ||
    (candidate.roomType && candidate.roomType === source.roomType) ||
    (candidate.location?.district &&
      candidate.location.district === source.location?.district) ||
    (candidate.location?.city && candidate.location.city === source.location?.city)
  );
};

const matchesSavedSearch = (filters, property) => {
  const search = (filters.search || "").toLowerCase();
  const textFields = [property.title, property.description, property.location?.address];
  return (
    (!search || textFields.some((value) => (value || "").toLowerCase().includes(search))) &&
    (!filters.city || property.location?.city?.toLowerCase().includes(filters.city.toLowerCase())) &&
    (!filters.district || property.location?.district?.toLowerCase().includes(filters.district.toLowerCase())) &&
    (filters.minPrice === undefined || property.price >= filters.minPrice) &&
    (filters.maxPrice === undefined || property.price <= filters.maxPrice) &&
    (!filters.propertyType || filters.propertyType === property.propertyType) &&
    (!filters.roomType || filters.roomType === property.roomType) &&
    (!filters.facilities?.length || filters.facilities.every((facility) =>
      property.facilities?.includes(facility)
    )) &&
    (!filters.genderPreference ||
      ["Any", filters.genderPreference].includes(property.genderPreference)) &&
    (filters.minAvailableRooms === undefined ||
      property.availableRooms >= filters.minAvailableRooms) &&
    (!filters.recentDays ||
      property.createdAt >= new Date(Date.now() - filters.recentDays * 86400000)) &&
    (!filters.verifiedLandlordOnly ||
      property.landlord?.landlordVerificationStatus === "verified")
  );
};

const scoreRecommendation = (property, context = {}) => {
  const {
    hasSignals = false,
    preferences,
    savedProperties = [],
    inquiredProperties = [],
    viewedProperties = [],
    savedSearches = [],
  } = context;
  let score = 0;
  const reasons = [];
  if (!hasSignals) return { property, score, reasons: ["Recently listed"] };

  if (preferences?.propertyTypes?.includes(property.propertyType)) {
    score += 5;
    reasons.push(`Matches your preferred ${property.propertyType.toLowerCase()} type`);
  }
  if (preferences?.roomTypes?.includes(property.roomType)) {
    score += 4;
    reasons.push(`Matches your preferred ${property.roomType.toLowerCase()}`);
  }
  if (preferences?.districts?.includes(property.location?.district)) {
    score += 4;
    reasons.push(`In your preferred district: ${property.location.district}`);
  }
  const matchedFacilities = (property.facilities || [])
    .filter((facility) => preferences?.facilities?.includes(facility));
  if (matchedFacilities.length) {
    score += Math.min(matchedFacilities.length, 4);
    reasons.push(`Matches ${matchedFacilities.length} preferred facilities`);
  }
  if (
    preferences?.genderPreference &&
    ["Any", preferences.genderPreference].includes(property.genderPreference)
  ) {
    score += 2;
    reasons.push("Matches your gender preference");
  }
  if (
    preferences?.minPrice !== undefined &&
    property.price >= preferences.minPrice &&
    (preferences.maxPrice === undefined || property.price <= preferences.maxPrice)
  ) {
    score += 2;
    reasons.push("Within your preferred price range");
  } else if (
    preferences?.maxPrice !== undefined &&
    preferences.minPrice === undefined &&
    property.price <= preferences.maxPrice
  ) {
    score += 2;
    reasons.push("Within your preferred price range");
  }
  if (
    preferences?.minAvailableRooms !== undefined &&
    property.availableRooms >= preferences.minAvailableRooms
  ) {
    score += 1;
    reasons.push("Has enough available rooms");
  }
  if (
    preferences?.verifiedLandlordOnly &&
    property.landlord?.landlordVerificationStatus === "verified"
  ) {
    score += 2;
    reasons.push("Listed by a verified landlord");
  }

  if (savedProperties.some((source) => contentMatches(property, source))) {
    score += 5;
    reasons.push("Similar to a property you saved");
  }
  if (inquiredProperties.some((source) => contentMatches(property, source))) {
    score += 4;
    reasons.push("Similar to a property you inquired about");
  }
  if (viewedProperties.some((source) => contentMatches(property, source))) {
    score += 2;
    reasons.push("Similar to a property you viewed");
  }
  if (savedSearches.some(({ filters = {} }) => matchesSavedSearch(filters, property))) {
    score += 3;
    reasons.push("Matches one of your saved searches");
  }

  if (!reasons.length) reasons.push("Recently listed");
  return { property, score, reasons };
};

const getRecommendations = async (seekerId, limit = 6) => {
  const visitorKey = createVisitorKey(seekerId);
  const [preferences, saved, inquiries, views, savedSearches, candidates] = await Promise.all([
    DiscoveryPreference.findOne({ seeker: seekerId }).lean(),
    SavedProperty.find({ seeker: seekerId })
      .populate("property", "propertyType roomType price facilities location")
      .lean(),
    Inquiry.find({ seeker: seekerId })
      .populate("property", "propertyType roomType price facilities location")
      .lean(),
    PropertyView.find({ visitorKey })
      .select("+visitorKey property viewedAt")
      .sort({ viewedAt: -1 })
      .limit(100)
      .populate("property", "propertyType roomType price facilities location")
      .lean(),
    SavedSearch.find({ seeker: seekerId }).select("filters").lean(),
    Property.find(buildAvailablePropertyFilter())
      .select("-__v")
      .populate(population)
      .sort({ createdAt: -1 })
      .limit(300)
      .lean(),
  ]);

  const savedProperties = saved.map((item) => item.property).filter(Boolean);
  const inquiredProperties = inquiries.map((item) => item.property).filter(Boolean);
  const viewedProperties = views.map((item) => item.property).filter(Boolean);
  const hasSignals = Boolean(
    preferences &&
    (
      preferences.propertyTypes?.length ||
      preferences.roomTypes?.length ||
      preferences.districts?.length ||
      preferences.facilities?.length ||
      preferences.genderPreference ||
      preferences.minPrice !== undefined ||
      preferences.maxPrice !== undefined
    ) ||
    savedProperties.length ||
    inquiredProperties.length ||
    viewedProperties.length ||
    savedSearches.length
  );
  const savedPropertyIds = new Set(
    savedProperties.map((property) => property._id.toString())
  );

  const context = {
    hasSignals,
    preferences,
    savedProperties,
    inquiredProperties,
    viewedProperties,
    savedSearches,
  };
  const rated = candidates
    .filter((property) => !savedPropertyIds.has(property._id.toString()))
    .map((property) => scoreRecommendation(property, context));

  rated.sort((a, b) =>
    b.score - a.score ||
    new Date(b.property.createdAt) - new Date(a.property.createdAt)
  );
  return rated.slice(0, limit).map(({ property, reasons }) => ({
    ...property,
    recommendationReasons: reasons,
  }));
};

module.exports = {
  getRecommendations,
  contentMatches,
  matchesSavedSearch,
  scoreRecommendation,
};
