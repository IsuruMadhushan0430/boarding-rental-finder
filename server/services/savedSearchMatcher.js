const SavedSearch = require("../models/SavedSearch");
const SavedSearchAlert = require("../models/SavedSearchAlert");
const { createNotification } = require("./notificationService");
const { escapeRegex } = require("../utils/propertySearchFilters");
const User = require("../models/User");

const isMatch = (savedSearch, property) => {
  const filters = savedSearch.filters || {};
  const textFields = [
    property.title,
    property.description,
    property.location?.address,
  ];

  return (
    (!filters.search ||
      textFields.some((value) =>
        new RegExp(escapeRegex(filters.search), "i").test(value || "")
      )) &&
    (!filters.city ||
      (property.location?.city || "")
        .toLowerCase()
        .includes(filters.city.toLowerCase())) &&
    (!filters.district ||
      (property.location?.district || "")
        .toLowerCase()
        .includes(filters.district.toLowerCase())) &&
    (filters.minPrice === undefined || property.price >= filters.minPrice) &&
    (filters.maxPrice === undefined || property.price <= filters.maxPrice) &&
    (!filters.propertyType || property.propertyType === filters.propertyType) &&
    (!filters.roomType || property.roomType === filters.roomType) &&
    (!filters.facilities?.length ||
      filters.facilities.every((facility) =>
        property.facilities?.includes(facility)
      )) &&
    (!filters.genderPreference ||
      ["Any", filters.genderPreference].includes(property.genderPreference)) &&
    (filters.minAvailableRooms === undefined ||
      property.availableRooms >= filters.minAvailableRooms) &&
    (!filters.recentDays ||
      property.createdAt >= new Date(Date.now() - filters.recentDays * 86400000)) &&
    (!filters.verifiedLandlordOnly ||
      (property.landlord?.landlordVerificationStatus ||
        property.landlordVerificationStatus) === "verified")
  );
};

const candidateQuery = (property) => ({
  alertEnabled: true,
  $and: [
    {
      $or: [
        { "filters.minPrice": { $exists: false } },
        { "filters.minPrice": null },
        { "filters.minPrice": { $lte: property.price } },
      ],
    },
    {
      $or: [
        { "filters.maxPrice": { $exists: false } },
        { "filters.maxPrice": null },
        { "filters.maxPrice": { $gte: property.price } },
      ],
    },
    {
      $or: [
        { "filters.propertyType": "" },
        { "filters.propertyType": property.propertyType },
      ],
    },
    {
      $or: [
        { "filters.roomType": "" },
        { "filters.roomType": property.roomType },
      ],
    },
    {
      $expr: {
        $setIsSubset: [
          { $ifNull: ["$filters.facilities", []] },
          { $literal: property.facilities || [] },
        ],
      },
    },
    {
      $or: [
        { "filters.genderPreference": { $exists: false } },
        { "filters.genderPreference": "" },
        { "filters.genderPreference": property.genderPreference },
        ...(property.genderPreference === "Any"
          ? [{ "filters.genderPreference": { $in: ["Male", "Female"] } }]
          : []),
      ],
    },
    {
      $or: [
        { "filters.minAvailableRooms": { $exists: false } },
        { "filters.minAvailableRooms": null },
        { "filters.minAvailableRooms": { $lte: property.availableRooms } },
      ],
    },
  ],
});

const alertLink = (filters = {}) => {
  const params = new URLSearchParams();
  for (const key of [
    "search",
    "city",
    "district",
    "minPrice",
    "maxPrice",
    "propertyType",
    "roomType",
    "genderPreference",
    "minAvailableRooms",
    "verifiedLandlordOnly",
    "recentDays",
    "sort",
  ]) {
    if (filters[key] !== undefined && filters[key] !== "") {
      params.set(key, filters[key]);
    }
  }
  for (const facility of filters.facilities || []) {
    params.append("facilities", facility);
  }
  return `/properties?${params.toString()}`;
};

const createAlertRecord = async (savedSearch, property) => {
  try {
    return await SavedSearchAlert.create({
      savedSearch: savedSearch._id,
      property: property._id,
      seeker: savedSearch.seeker,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return SavedSearchAlert.findOne({
      savedSearch: savedSearch._id,
      property: property._id,
    });
  }
};

const sendInstantAlert = async (savedSearch, property, alert) => {
  if (alert.status !== "pending" || alert.notification) return;

  const location = [
    property.location?.city,
    property.location?.district,
  ].filter(Boolean).join(", ");
  const notification = await createNotification({
    recipient: savedSearch.seeker,
    type: "SAVED_SEARCH_INSTANT",
    title: "New property matching your search",
    message: `${property.title} in ${location || "Sri Lanka"} is available for LKR ${Number(property.price).toLocaleString()}/month. Matches "${savedSearch.name}".`.slice(0, 500),
    relatedProperty: property._id,
    relatedSavedSearch: savedSearch._id,
    relatedSavedSearchAlert: alert._id,
    deduplicationKey: `saved-search-alert:${alert._id}`,
    targetUrl: `/properties/${property._id}`,
  });

  await SavedSearchAlert.updateOne(
    { _id: alert._id, status: "pending" },
    { $set: { notification: notification._id, status: "sent" } }
  );
  await SavedSearch.updateOne(
    { _id: savedSearch._id },
    { $set: { lastNotifiedAt: new Date(), lastCheckedAt: new Date() } }
  );
};

const processApprovedProperty = async (property) => {
  if (
    !property ||
    property.status !== "Approved" ||
    !property.isAvailable ||
    (property.expiresAt && property.expiresAt <= new Date())
  ) {
    return 0;
  }

  let propertyForMatching = property;
  const needsVerifiedCheck = await SavedSearch.exists({
    alertEnabled: true,
    "filters.verifiedLandlordOnly": true,
  });
  if (needsVerifiedCheck && property.landlord?.landlordVerificationStatus === undefined) {
    const landlord = await User.findById(property.landlord)
      .select("landlordVerificationStatus")
      .lean();
    propertyForMatching = {
      ...(property.toObject ? property.toObject() : property),
      landlordVerificationStatus: landlord?.landlordVerificationStatus,
    };
  }

  let matchedCount = 0;
  const candidates = SavedSearch.find(candidateQuery(property))
    .select("seeker name filters notificationFrequency")
    .cursor({ batchSize: 100 });

  for await (const savedSearch of candidates) {
    try {
      await SavedSearch.updateOne(
        { _id: savedSearch._id },
        { $set: { lastCheckedAt: new Date() } }
      );
      if (!isMatch(savedSearch, propertyForMatching)) continue;

      const alert = await createAlertRecord(savedSearch, property);
      if (!alert) continue;
      matchedCount += 1;
      if (savedSearch.notificationFrequency === "instant") {
        await sendInstantAlert(savedSearch, property, alert);
      }
    } catch (error) {
      console.error("Saved search alert creation error:", {
        savedSearchId: savedSearch._id.toString(),
        propertyId: property._id.toString(),
        error,
      });
    }
  }

  return matchedCount;
};

const getColomboDate = () => {
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const date = Object.fromEntries(
    dateParts
      .filter(({ type }) => ["year", "month", "day"].includes(type))
      .map(({ type, value }) => [type, value])
  );
  return `${date.year}-${date.month}-${date.day}`;
};

const processDailyDigests = async () => {
  const cutoff = new Date();
  const pendingAlerts = SavedSearchAlert.find({
    status: "pending",
    createdAt: { $lte: cutoff },
  })
    .populate({
      path: "property",
      select: "status isAvailable expiresAt title description price propertyType roomType facilities location genderPreference availableRooms createdAt landlord",
      populate: { path: "landlord", select: "landlordVerificationStatus" },
    })
    .populate("savedSearch", "filters alertEnabled notificationFrequency")
    .cursor({ batchSize: 100 });

  for await (const alert of pendingAlerts) {
    if (
      !alert.property ||
      alert.property.status !== "Approved" ||
      !alert.property.isAvailable ||
      (alert.property.expiresAt && alert.property.expiresAt <= new Date()) ||
      !alert.savedSearch ||
      !alert.savedSearch.alertEnabled ||
      alert.savedSearch.notificationFrequency !== "daily" ||
      !isMatch(alert.savedSearch, alert.property)
    ) {
      await SavedSearchAlert.updateOne(
        { _id: alert._id, status: "pending" },
        { $set: { status: "skipped" } }
      );
    }
  }

  const groups = SavedSearchAlert.aggregate([
    { $match: { status: "pending", createdAt: { $lte: cutoff } } },
    {
      $group: {
        _id: "$savedSearch",
        count: { $sum: 1 },
      },
    },
  ]).cursor({ batchSize: 100 });
  const digestDate = getColomboDate();

  await groups.eachAsync(async (group) => {
    try {
      const savedSearch = await SavedSearch.findById(group._id);
      const pendingFilter = {
        savedSearch: group._id,
        status: "pending",
        createdAt: { $lte: cutoff },
      };

      if (
        !savedSearch ||
        !savedSearch.alertEnabled ||
        savedSearch.notificationFrequency !== "daily"
      ) {
        await SavedSearchAlert.updateMany(
          pendingFilter,
          { $set: { status: "skipped" } }
        );
        return;
      }

      const notification = await createNotification({
        recipient: savedSearch.seeker,
        type: "SAVED_SEARCH_DAILY",
        title: "Your daily property search digest",
        message: `${group.count} new ${group.count === 1 ? "property matches" : "properties match"} "${savedSearch.name}".`,
        relatedSavedSearch: savedSearch._id,
        deduplicationKey: `saved-search-digest:${savedSearch._id}:${digestDate}`,
        targetUrl: alertLink(savedSearch.filters),
      });

      await SavedSearchAlert.updateMany(
        pendingFilter,
        {
          $set: {
            notification: notification._id,
            status: "sent",
          },
        }
      );
      await SavedSearch.updateOne(
        { _id: savedSearch._id },
        { $set: { lastNotifiedAt: new Date() } }
      );
    } catch (error) {
      console.error("Daily saved search digest error:", {
        savedSearchId: group._id.toString(),
        error,
      });
    }
  });
};

module.exports = {
  isMatch,
  processApprovedProperty,
  processDailyDigests,
};
