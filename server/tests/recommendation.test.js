const test = require("node:test");
const assert = require("node:assert/strict");
const {
  contentMatches,
  matchesSavedSearch,
  scoreRecommendation,
} = require("../services/recommendationService");

const listing = {
  _id: "property-1",
  title: "Furnished Annex",
  description: "A private annex with Wi-Fi.",
  propertyType: "Annex",
  roomType: "Single Room",
  price: 35000,
  availableRooms: 2,
  genderPreference: "Any",
  facilities: ["Wi-Fi", "Water"],
  location: {
    address: "Main Road",
    city: "Colombo",
    district: "Colombo",
  },
  createdAt: new Date(),
  landlord: { landlordVerificationStatus: "verified" },
};

test("recommendation reasons reflect preference and saved-property matches", () => {
  const scored = scoreRecommendation(listing, {
    hasSignals: true,
    preferences: {
      propertyTypes: ["Annex"],
      districts: ["Colombo"],
      facilities: ["Wi-Fi"],
      genderPreference: "Female",
      verifiedLandlordOnly: true,
    },
    savedProperties: [{
      propertyType: "Annex",
      location: { district: "Gampaha" },
    }],
  });

  assert.ok(scored.score >= 16);
  assert.ok(scored.reasons.includes("Matches your preferred annex type"));
  assert.ok(scored.reasons.includes("Matches 1 preferred facilities"));
  assert.ok(scored.reasons.includes("Similar to a property you saved"));
  assert.equal(Object.hasOwn(scored, "visitorKey"), false);
});

test("saved-search and activity matching uses actual listing attributes", () => {
  assert.equal(contentMatches(listing, {
    propertyType: "House",
    location: { district: "Colombo" },
  }), true);
  assert.equal(matchesSavedSearch({
    search: "furnished",
    city: "col",
    district: "col",
    minPrice: 30000,
    maxPrice: 40000,
    propertyType: "Annex",
    facilities: ["Wi-Fi", "Water"],
    genderPreference: "Female",
    minAvailableRooms: 2,
    verifiedLandlordOnly: true,
    recentDays: 7,
  }, listing), true);
  assert.equal(matchesSavedSearch({ city: "Kandy" }, listing), false);
});

test("cold-start recommendations explain their recent-listing fallback", () => {
  const scored = scoreRecommendation(listing, { hasSignals: false });
  assert.deepEqual(scored.reasons, ["Recently listed"]);
  assert.equal(scored.score, 0);
});
