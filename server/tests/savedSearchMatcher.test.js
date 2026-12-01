const test = require("node:test");
const assert = require("node:assert/strict");
const { isMatch } = require("../services/savedSearchMatcher");

const property = {
  title: "Garden Annex",
  description: "A furnished room near the city centre.",
  price: 25000,
  propertyType: "Annex",
  roomType: "Single Room",
  facilities: ["Wi-Fi", "Water", "Parking"],
  location: {
    address: "12 Garden Road",
    city: "Colombo",
    district: "Colombo",
  },
};

test("saved search matching applies the existing public-search semantics", () => {
  assert.equal(
    isMatch(
      {
        filters: {
          search: "annex",
          city: "col",
          district: "LOM",
          minPrice: 25000,
          maxPrice: 25000,
          propertyType: "Annex",
          roomType: "Single Room",
          facilities: ["Wi-Fi", "Water"],
        },
      },
      property
    ),
    true
  );
});

test("saved search matching requires every selected facility and respects bounds", () => {
  const mismatches = [
    { facilities: ["CCTV"] },
    { minPrice: 25001 },
    { maxPrice: 24999 },
    { search: "annex+" },
    { city: "Kandy" },
  ];

  for (const filters of mismatches) {
    assert.equal(isMatch({ filters }, property), false, JSON.stringify(filters));
  }
});

test("empty filters do not constrain property attributes", () => {
  assert.equal(isMatch({ filters: { facilities: [] } }, property), true);
});

test("saved search matching applies new preference filters", () => {
  const listing = {
    ...property,
    genderPreference: "Any",
    availableRooms: 2,
    createdAt: new Date(),
    landlord: { landlordVerificationStatus: "verified" },
  };
  assert.equal(isMatch({
    filters: {
      genderPreference: "Female",
      minAvailableRooms: 2,
      recentDays: 7,
      verifiedLandlordOnly: true,
    },
  }, listing), true);
  assert.equal(isMatch({
    filters: { minAvailableRooms: 3 },
  }, listing), false);
  assert.equal(isMatch({
    filters: { verifiedLandlordOnly: true },
  }, { ...listing, landlord: { landlordVerificationStatus: "not_submitted" } }), false);
});
