const DiscoveryPreference = require("../models/DiscoveryPreference");
const {
  PROPERTY_TYPES,
  ROOM_TYPES,
  FACILITIES,
} = require("../utils/propertySearchValidation");

const arrayField = (value, key, validValues, maxLength = 60) => {
  if (!Array.isArray(value) || value.length > 20) {
    throw new Error(`${key} must be a list of up to 20 values.`);
  }
  const normalized = value.map((item) => {
    if (typeof item !== "string" || !item.trim() || item.trim().length > maxLength) {
      throw new Error(`Invalid ${key} value.`);
    }
    const text = item.trim();
    if (validValues && !validValues.includes(text)) {
      throw new Error(`Invalid ${key} value.`);
    }
    return text;
  });
  return [...new Set(normalized)];
};

const optionalPrice = (value, key) => {
  if (value === null || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`${key} must be a non-negative number.`);
  }
  return number;
};

const normalizePreferences = (body) => {
  const allowed = [
    "propertyTypes", "roomTypes", "districts", "facilities",
    "genderPreference", "minPrice", "maxPrice", "minAvailableRooms",
    "verifiedLandlordOnly",
  ];
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !allowed.includes(key))) {
    throw new Error("Invalid discovery preferences.");
  }

  const preferences = {};
  if (body.propertyTypes !== undefined) {
    preferences.propertyTypes = arrayField(body.propertyTypes, "propertyTypes", PROPERTY_TYPES);
  }
  if (body.roomTypes !== undefined) {
    preferences.roomTypes = arrayField(body.roomTypes, "roomTypes", ROOM_TYPES);
  }
  if (body.districts !== undefined) {
    preferences.districts = arrayField(body.districts, "districts");
  }
  if (body.facilities !== undefined) {
    preferences.facilities = arrayField(body.facilities, "facilities", FACILITIES);
  }
  if (body.genderPreference !== undefined) {
    if (!["", "Male", "Female"].includes(body.genderPreference)) {
      throw new Error("Gender preference must be Male or Female.");
    }
    preferences.genderPreference = body.genderPreference;
  }
  for (const key of ["minPrice", "maxPrice"]) {
    if (body[key] !== undefined) preferences[key] = optionalPrice(body[key], key);
  }
  if (preferences.minPrice !== undefined && preferences.minPrice !== null &&
      preferences.maxPrice !== undefined && preferences.maxPrice !== null &&
      preferences.minPrice > preferences.maxPrice) {
    throw new Error("Minimum price cannot exceed maximum price.");
  }
  if (body.minAvailableRooms !== undefined) {
    const rooms = body.minAvailableRooms === null || body.minAvailableRooms === ""
      ? null
      : Number(body.minAvailableRooms);
    if (rooms !== null && (!Number.isInteger(rooms) || rooms < 0 || rooms > 100)) {
      throw new Error("Minimum available rooms must be a whole number from 0 to 100.");
    }
    preferences.minAvailableRooms = rooms;
  }
  if (body.verifiedLandlordOnly !== undefined) {
    if (typeof body.verifiedLandlordOnly !== "boolean") {
      throw new Error("verifiedLandlordOnly must be a boolean.");
    }
    preferences.verifiedLandlordOnly = body.verifiedLandlordOnly;
  }
  return preferences;
};

const getDiscoveryPreferences = async (req, res) => {
  try {
    const preferences = await DiscoveryPreference.findOne({ seeker: req.user._id })
      .select("-seeker -__v -_id -createdAt -updatedAt")
      .lean();
    res.status(200).json({
      preferences: preferences || {
        propertyTypes: [],
        roomTypes: [],
        districts: [],
        facilities: [],
        genderPreference: "",
        verifiedLandlordOnly: false,
      },
    });
  } catch (error) {
    console.error("Discovery preferences retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve discovery preferences." });
  }
};

const updateDiscoveryPreferences = async (req, res) => {
  let preferences;
  try {
    preferences = normalizePreferences(req.body);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const unset = {};
    for (const key of ["minPrice", "maxPrice", "minAvailableRooms"]) {
      if (preferences[key] === null) {
        unset[key] = 1;
        delete preferences[key];
      }
    }
    const updated = await DiscoveryPreference.findOneAndUpdate(
      { seeker: req.user._id },
      {
        $set: preferences,
        ...(Object.keys(unset).length ? { $unset: unset } : {}),
        $setOnInsert: { seeker: req.user._id },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).select("-seeker -__v -_id -createdAt -updatedAt").lean();
    res.status(200).json({ message: "Discovery preferences saved.", preferences: updated });
  } catch (error) {
    console.error("Discovery preferences update error:", error);
    res.status(500).json({ message: "Unable to save discovery preferences." });
  }
};

module.exports = { getDiscoveryPreferences, updateDiscoveryPreferences };
