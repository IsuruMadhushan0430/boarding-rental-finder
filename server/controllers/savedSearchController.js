const SavedSearch = require("../models/SavedSearch");
const SavedSearchAlert = require("../models/SavedSearchAlert");
const Notification = require("../models/Notification");
const { isValidObjectId } = require("../utils/idValidation");
const { emitToUser, emitUnreadCounts } = require("../realtime/socketServer");

const inputError = (message) => Object.assign(new Error(message), { name: "InputError" });
const propertyTypes = ["Boarding House", "Annex", "House", "Apartment"];
const roomTypes = ["Single Room", "Shared Room", "Full House"];
const facilities = [
  "Wi-Fi",
  "Water",
  "Electricity",
  "Kitchen",
  "Parking",
  "Attached Bathroom",
  "Furnished",
  "Air Conditioning",
  "CCTV",
];
const filterKeys = [
  "search",
  "city",
  "district",
  "minPrice",
  "maxPrice",
  "propertyType",
  "roomType",
  "facilities",
  "genderPreference",
  "minAvailableRooms",
  "verifiedLandlordOnly",
  "recentDays",
  "sort",
];
const bodyKeys = ["name", "filters", "alertEnabled", "notificationFrequency"];

const invalid = (res, message) => res.status(400).json({ message });

const normalizeFilters = (input, base = {}) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw inputError("Filters must be an object.");
  }
  if (Object.keys(input).some((key) => !filterKeys.includes(key))) {
    throw inputError("Filters contain an unsupported field.");
  }

  const result = {
    search: base.search || "",
    city: base.city || "",
    district: base.district || "",
    minPrice: base.minPrice,
    maxPrice: base.maxPrice,
    propertyType: base.propertyType || "",
    roomType: base.roomType || "",
    facilities: base.facilities || [],
    genderPreference: base.genderPreference || "",
    minAvailableRooms: base.minAvailableRooms,
    verifiedLandlordOnly: base.verifiedLandlordOnly || false,
    recentDays: base.recentDays,
    sort: base.sort || "relevance",
  };

  for (const key of ["search", "city", "district"]) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== "string") {
      throw inputError(`${key} must be text.`);
    }
    const value = input[key].trim();
    const maximum = key === "district" ? 60 : 100;
    if (value.length > maximum) {
      throw inputError(`${key} must be ${maximum} characters or fewer.`);
    }
    result[key] = value;
  }

  for (const [key, choices] of [
    ["propertyType", propertyTypes],
    ["roomType", roomTypes],
  ]) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== "string" ||
        (input[key] !== "" && !choices.includes(input[key]))) {
      throw inputError(`Invalid ${key}.`);
    }
    result[key] = input[key];
  }

  if (input.facilities !== undefined) {
    if (!Array.isArray(input.facilities) ||
        input.facilities.some((item) => typeof item !== "string" || !facilities.includes(item))) {
      throw inputError("Invalid facilities filter.");
    }
    result.facilities = [...new Set(input.facilities)];
  }

  if (input.genderPreference !== undefined) {
    if (!["", "Male", "Female"].includes(input.genderPreference)) {
      throw inputError("Invalid gender preference.");
    }
    result.genderPreference = input.genderPreference;
  }
  if (input.minAvailableRooms !== undefined) {
    if (input.minAvailableRooms === null || input.minAvailableRooms === "") {
      delete result.minAvailableRooms;
    } else {
      const rooms = Number(input.minAvailableRooms);
      if (!Number.isInteger(rooms) || rooms < 0 || rooms > 100) {
        throw inputError("Minimum available rooms must be a whole number from 0 to 100.");
      }
      result.minAvailableRooms = rooms;
    }
  }
  if (input.verifiedLandlordOnly !== undefined) {
    if (typeof input.verifiedLandlordOnly !== "boolean") {
      throw inputError("verifiedLandlordOnly must be a boolean.");
    }
    result.verifiedLandlordOnly = input.verifiedLandlordOnly;
  }
  if (input.recentDays !== undefined) {
    if (input.recentDays === null || input.recentDays === "") {
      delete result.recentDays;
    } else {
      const days = Number(input.recentDays);
      if (![7, 30, 90].includes(days)) throw inputError("Recent days must be 7, 30 or 90.");
      result.recentDays = days;
    }
  }
  if (input.sort !== undefined) {
    const sorts = ["relevance", "price_asc", "price_desc", "newest", "most_viewed", "most_popular"];
    if (!sorts.includes(input.sort)) throw inputError("Invalid sort option.");
    result.sort = input.sort;
  }

  for (const key of ["minPrice", "maxPrice"]) {
    if (input[key] === undefined) continue;
    if (
      input[key] === null ||
      (typeof input[key] === "string" && input[key].trim() === "")
    ) {
      delete result[key];
      continue;
    }
    if (typeof input[key] !== "number" && typeof input[key] !== "string") {
      throw inputError(`${key} must be a non-negative number.`);
    }
    const price = Number(input[key]);
    if (!Number.isFinite(price) || price < 0) {
      throw inputError(`${key} must be a non-negative number.`);
    }
    result[key] = price;
  }

  if (result.minPrice !== undefined && result.maxPrice !== undefined &&
      result.minPrice > result.maxPrice) {
    throw inputError("Minimum price cannot exceed maximum price.");
  }

  return result;
};

const hasCriteria = (filters) =>
  Boolean(
    filters.search ||
    filters.city ||
    filters.district ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    filters.propertyType ||
    filters.roomType ||
    filters.facilities?.length
    || filters.genderPreference
    || filters.minAvailableRooms !== undefined
    || filters.verifiedLandlordOnly
    || filters.recentDays
  );

const normalizePayload = (body, existing) => {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !bodyKeys.includes(key))) {
    throw inputError("Invalid saved search data.");
  }

  const update = {};
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim() ||
        body.name.trim().length > 80) {
      throw inputError("Search name is required and must be 80 characters or fewer.");
    }
    update.name = body.name.trim();
  }

  if (body.filters !== undefined) {
    const baseFilters = existing?.filters?.toObject
      ? existing.filters.toObject()
      : existing?.filters;
    update.filters = normalizeFilters(body.filters, baseFilters);
  } else if (existing) {
    update.filters = existing.filters.toObject
      ? existing.filters.toObject()
      : existing.filters;
  }

  if (body.alertEnabled !== undefined) {
    if (typeof body.alertEnabled !== "boolean") {
      throw inputError("alertEnabled must be a boolean.");
    }
    update.alertEnabled = body.alertEnabled;
  }

  if (body.notificationFrequency !== undefined) {
    if (!["instant", "daily"].includes(body.notificationFrequency)) {
      throw inputError("Notification frequency must be instant or daily.");
    }
    update.notificationFrequency = body.notificationFrequency;
  }

  if (!existing && (!update.name || !update.filters)) {
    throw inputError("Search name and filters are required.");
  }
  if (!hasCriteria(update.filters || existing?.filters)) {
    throw inputError("Add at least one filter before saving this search.");
  }

  return update;
};

const getSavedSearches = async (req, res) => {
  try {
    const savedSearches = await SavedSearch.find({ seeker: req.user._id })
      .select("-seeker -__v")
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ savedSearches });
  } catch (error) {
    console.error("Saved searches retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve saved searches." });
  }
};

const getSavedSearch = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return invalid(res, "Invalid saved search ID.");
    }
    const savedSearch = await SavedSearch.findOne({
      _id: req.params.id,
      seeker: req.user._id,
    }).select("-seeker -__v");
    if (!savedSearch) {
      return res.status(404).json({ message: "Saved search not found." });
    }
    res.status(200).json({ savedSearch });
  } catch (error) {
    console.error("Saved search retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve saved search." });
  }
};

const createSavedSearch = async (req, res) => {
  try {
    const values = normalizePayload(req.body);
    const savedSearch = await SavedSearch.create({
      ...values,
      seeker: req.user._id,
    });
    const savedSearchData = savedSearch.toObject({ versionKey: false });
    delete savedSearchData.seeker;
    res.status(201).json({
      message: "Saved search created.",
      savedSearch: savedSearchData,
    });
  } catch (error) {
    if (error.name === "InputError" || error.name === "ValidationError") {
      return invalid(res, error.message);
    }
    console.error("Saved search creation error:", error);
    res.status(500).json({ message: "Unable to create saved search." });
  }
};

const updateSavedSearch = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return invalid(res, "Invalid saved search ID.");
    }
    const savedSearch = await SavedSearch.findOne({
      _id: req.params.id,
      seeker: req.user._id,
    });
    if (!savedSearch) {
      return res.status(404).json({ message: "Saved search not found." });
    }

    Object.assign(savedSearch, normalizePayload(req.body, savedSearch));
    await savedSearch.save();
    if (req.body.alertEnabled === false) {
      await SavedSearchAlert.updateMany(
        { savedSearch: savedSearch._id, status: "pending" },
        { $set: { status: "skipped" } }
      );
    }
    const savedSearchData = savedSearch.toObject({ versionKey: false });
    delete savedSearchData.seeker;
    res.status(200).json({
      message: "Saved search updated.",
      savedSearch: savedSearchData,
    });
  } catch (error) {
    if (error.name === "InputError" || error.name === "ValidationError") {
      return invalid(res, error.message);
    }
    console.error("Saved search update error:", error);
    res.status(500).json({ message: "Unable to update saved search." });
  }
};

const deleteSavedSearch = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return invalid(res, "Invalid saved search ID.");
    }
    const savedSearch = await SavedSearch.findOneAndDelete({
      _id: req.params.id,
      seeker: req.user._id,
    });
    if (!savedSearch) {
      return res.status(404).json({ message: "Saved search not found." });
    }

    await Promise.all([
      SavedSearchAlert.deleteMany({ savedSearch: savedSearch._id }),
      Notification.deleteMany({
        recipient: req.user._id,
        relatedSavedSearch: savedSearch._id,
      }),
    ]);
    emitToUser(req.user._id, "notification_deleted", {
      relatedSavedSearch: savedSearch._id.toString(),
    });
    await emitUnreadCounts(req.user._id);
    res.status(200).json({ message: "Saved search deleted." });
  } catch (error) {
    console.error("Saved search deletion error:", error);
    res.status(500).json({ message: "Unable to delete saved search." });
  }
};

const toggleSavedSearchAlert = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return invalid(res, "Invalid saved search ID.");
    }
    const savedSearch = await SavedSearch.findOne({
      _id: req.params.id,
      seeker: req.user._id,
    });
    if (!savedSearch) {
      return res.status(404).json({ message: "Saved search not found." });
    }
    savedSearch.alertEnabled = !savedSearch.alertEnabled;
    await savedSearch.save();
    if (!savedSearch.alertEnabled) {
      await SavedSearchAlert.updateMany(
        { savedSearch: savedSearch._id, status: "pending" },
        { $set: { status: "skipped" } }
      );
    }
    const savedSearchData = savedSearch.toObject({ versionKey: false });
    delete savedSearchData.seeker;
    res.status(200).json({
      message: `Alerts ${savedSearch.alertEnabled ? "enabled" : "disabled"}.`,
      savedSearch: savedSearchData,
    });
  } catch (error) {
    console.error("Saved search alert toggle error:", error);
    res.status(500).json({ message: "Unable to update alert setting." });
  }
};

module.exports = {
  getSavedSearches,
  getSavedSearch,
  createSavedSearch,
  updateSavedSearch,
  deleteSavedSearch,
  toggleSavedSearchAlert,
};
