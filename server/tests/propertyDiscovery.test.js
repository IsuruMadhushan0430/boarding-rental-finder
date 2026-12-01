const test = require("node:test");
const assert = require("node:assert/strict");
const { parsePropertySearchQuery } = require("../utils/propertySearchValidation");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");
const { buildPropertySearchFilter } = require("../utils/propertySearchFilters");
const { normalizePropertyLocation } = require("../utils/propertyCoordinates");

test("public discovery accepts validated filters and bounded nearby searches", () => {
  const parsed = parsePropertySearchQuery({
    propertyType: "Annex",
    facilities: ["Wi-Fi,Parking"],
    minPrice: "10000",
    maxPrice: "50000",
    genderPreference: "Female",
    minAvailableRooms: "2",
    verifiedLandlordOnly: "true",
    recentDays: "30",
    sort: "price_asc",
    page: "2",
    limit: "12",
    lat: "6.9271",
    lng: "79.8612",
    radiusKm: "25",
  });

  assert.deepEqual(parsed.filters.facilities, ["Wi-Fi", "Parking"]);
  assert.equal(parsed.filters.genderPreference, "Female");
  assert.equal(parsed.filters.verifiedLandlordOnly, true);
  assert.equal(parsed.page, 2);
  assert.equal(parsed.sort, "price_asc");
  assert.deepEqual(parsed.center, { lat: 6.9271, lng: 79.8612 });
  assert.equal(parsed.radiusKm, 25);
});

test("public discovery rejects invalid values and unpaired coordinates", () => {
  assert.throws(
    () => parsePropertySearchQuery({ minPrice: "500", maxPrice: "100" }),
    /Minimum price cannot exceed maximum price/
  );
  assert.throws(
    () => parsePropertySearchQuery({ lat: "6.9" }),
    /Latitude and longitude must be supplied together/
  );
  assert.throws(
    () => parsePropertySearchQuery({ radiusKm: "101", lat: "6.9", lng: "79.8" }),
    /Radius must be between 1 and 100/
  );
  assert.throws(
    () => parsePropertySearchQuery({ facilities: "unlisted-facility" }),
    /Invalid facilities/
  );
});

test("search filters retain public availability while adding independent criteria", () => {
  const criteria = buildPropertySearchFilter({
    search: "annex",
    genderPreference: "Female",
    minAvailableRooms: 2,
    recentDays: 7,
  });
  const filter = buildAvailablePropertyFilter(criteria);

  assert.equal(filter.status, "Approved");
  assert.equal(filter.isAvailable, true);
  assert.ok(filter.$or.some((clause) => clause.title));
  assert.deepEqual(filter.genderPreference.$in, ["Female", "Any"]);
  assert.equal(filter.availableRooms.$gte, 2);
  assert.ok(filter.$and.some((clause) => clause.createdAt?.$gte instanceof Date));
  assert.ok(filter.$and.some((clause) => clause.$or?.some((part) => part.expiresAt !== undefined)));
});

test("property GeoJSON uses longitude-first coordinates and rejects fabricated points", () => {
  const location = normalizePropertyLocation({
    address: "Main Road",
    city: "Colombo",
    district: "Colombo",
    coordinates: { lat: "6.9271", lng: "79.8612" },
    point: { type: "Point", coordinates: [0, 0] },
  });

  assert.deepEqual(location.point, {
    type: "Point",
    coordinates: [79.8612, 6.9271],
  });
  assert.equal(location.coordinates.lat, 6.9271);
  assert.throws(
    () => normalizePropertyLocation({ coordinates: { lat: 91, lng: 79 } }),
    /coordinates are invalid/
  );
  assert.throws(
    () => normalizePropertyLocation({ coordinates: { lat: 6.9 } }),
    /Both latitude and longitude/
  );
  assert.equal(
    Object.hasOwn(normalizePropertyLocation({ point: { type: "Point", coordinates: [0, 0] } }), "point"),
    false
  );
});
