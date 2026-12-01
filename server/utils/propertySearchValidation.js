const PROPERTY_TYPES = ["Boarding House", "Annex", "House", "Apartment"];
const ROOM_TYPES = ["Single Room", "Shared Room", "Full House"];
const FACILITIES = [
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
const SORT_OPTIONS = ["relevance", "price_asc", "price_desc", "newest", "most_viewed", "most_popular"];
const RECENT_DAYS = [7, 30, 90];
const ALLOWED_QUERY_KEYS = new Set([
  "search", "city", "district", "minPrice", "maxPrice", "roomType",
  "propertyType", "facilities", "page", "limit", "sort",
  "genderPreference", "minAvailableRooms", "verifiedLandlordOnly",
  "recentDays", "lat", "lng", "radiusKm",
]);

const searchError = (message) =>
  Object.assign(new Error(message), { name: "SearchValidationError" });

const parseText = (value, key, maxLength) => {
  if (value === undefined) return "";
  if (typeof value !== "string") throw searchError(`${key} must be text.`);
  const text = value.trim();
  if (text.length > maxLength) {
    throw searchError(`${key} must be ${maxLength} characters or fewer.`);
  }
  return text;
};

const parseNumber = (value, key, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  if (value === undefined || value === "") return undefined;
  if ((typeof value !== "string" && typeof value !== "number") || !Number.isFinite(Number(value))) {
    throw searchError(`${key} must be a valid number.`);
  }
  const number = Number(value);
  if (number < min || number > max) {
    throw searchError(`${key} must be between ${min} and ${max}.`);
  }
  return number;
};

const parseInteger = (value, key, { min, max }) => {
  const number = parseNumber(value, key, { min, max });
  if (number !== undefined && !Number.isInteger(number)) {
    throw searchError(`${key} must be a whole number.`);
  }
  return number;
};

const parsePropertySearchQuery = (query) => {
  const unsupported = Object.keys(query).find((key) => !ALLOWED_QUERY_KEYS.has(key));
  if (unsupported) throw searchError(`Unsupported search parameter: ${unsupported}.`);

  const filters = {
    search: parseText(query.search, "Search", 100),
    city: parseText(query.city, "City", 100),
    district: parseText(query.district, "District", 60),
  };
  for (const [key, choices] of [
    ["propertyType", PROPERTY_TYPES],
    ["roomType", ROOM_TYPES],
  ]) {
    const value = parseText(query[key], key, 40);
    if (value && !choices.includes(value)) throw searchError(`Invalid ${key}.`);
    if (value) filters[key] = value;
  }

  const facilities = (Array.isArray(query.facilities) ? query.facilities : [query.facilities])
    .filter((value) => value !== undefined)
    .flatMap((value) => String(value).split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  if (facilities.length > FACILITIES.length ||
      facilities.some((facility) => !FACILITIES.includes(facility))) {
    throw searchError("Invalid facilities filter.");
  }
  filters.facilities = [...new Set(facilities)];

  filters.minPrice = parseNumber(query.minPrice, "Minimum price");
  filters.maxPrice = parseNumber(query.maxPrice, "Maximum price");
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice) {
    throw searchError("Minimum price cannot exceed maximum price.");
  }

  const genderPreference = parseText(query.genderPreference, "Gender preference", 10);
  if (genderPreference && !["Male", "Female"].includes(genderPreference)) {
    throw searchError("Gender preference must be Male or Female.");
  }
  if (genderPreference) filters.genderPreference = genderPreference;

  filters.minAvailableRooms = parseInteger(query.minAvailableRooms, "Minimum available rooms", {
    min: 0,
    max: 100,
  });
  if (query.verifiedLandlordOnly !== undefined) {
    if (!["true", "false", true, false].includes(query.verifiedLandlordOnly)) {
      throw searchError("verifiedLandlordOnly must be true or false.");
    }
    filters.verifiedLandlordOnly = query.verifiedLandlordOnly === true ||
      query.verifiedLandlordOnly === "true";
  }

  filters.recentDays = parseInteger(query.recentDays, "Recent days", {
    min: 1,
    max: 90,
  });
  if (filters.recentDays !== undefined && !RECENT_DAYS.includes(filters.recentDays)) {
    throw searchError("Recent days must be 7, 30 or 90.");
  }

  const sort = query.sort === undefined ? "relevance" : parseText(query.sort, "Sort", 20);
  if (!SORT_OPTIONS.includes(sort)) throw searchError("Invalid sort option.");

  const page = parseInteger(query.page === undefined ? 1 : query.page, "Page", {
    min: 1,
    max: 10000,
  });
  const limit = parseInteger(query.limit === undefined ? 9 : query.limit, "Page size", {
    min: 1,
    max: 30,
  });

  const hasLatitude = query.lat !== undefined && query.lat !== "";
  const hasLongitude = query.lng !== undefined && query.lng !== "";
  if (hasLatitude !== hasLongitude) {
    throw searchError("Latitude and longitude must be supplied together.");
  }
  let center;
  let radiusKm;
  if (hasLatitude) {
    center = {
      lat: parseNumber(query.lat, "Latitude", { min: -90, max: 90 }),
      lng: parseNumber(query.lng, "Longitude", { min: -180, max: 180 }),
    };
    radiusKm = parseNumber(query.radiusKm === undefined ? 10 : query.radiusKm, "Radius", {
      min: 1,
      max: 100,
    });
  } else if (query.radiusKm !== undefined) {
    throw searchError("Latitude and longitude are required for a radius search.");
  }

  return { filters, page, limit, sort, center, radiusKm };
};

module.exports = {
  PROPERTY_TYPES,
  ROOM_TYPES,
  FACILITIES,
  SORT_OPTIONS,
  RECENT_DAYS,
  parsePropertySearchQuery,
  searchError,
};
