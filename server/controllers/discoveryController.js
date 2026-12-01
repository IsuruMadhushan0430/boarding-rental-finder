const { isValidObjectId } = require("../utils/idValidation");
const {
  getPublicProperties: searchProperties,
  getNearbyProperties,
  getPublicLocations,
  getSimilarProperties,
} = require("../services/propertyDiscoveryService");
const { getRecommendations } = require("../services/recommendationService");
const { parsePropertySearchQuery } = require("../utils/propertySearchValidation");

const invalidSearch = (error, res) => {
  if (error.name === "SearchValidationError") {
    res.status(400).json({ message: error.message });
    return true;
  }
  return false;
};

const getPublicProperties = async (req, res) => {
  try {
    const query = parsePropertySearchQuery(req.query);
    const result = await searchProperties(query);
    res.status(200).json(result);
  } catch (error) {
    if (invalidSearch(error, res)) return;
    console.error("Public property search error:", error);
    res.status(500).json({ message: "Unable to retrieve properties." });
  }
};

const getNearby = async (req, res) => {
  try {
    const query = parsePropertySearchQuery(req.query);
    if (!query.center) {
      return res.status(400).json({ message: "Latitude and longitude are required." });
    }
    const result = await getNearbyProperties(query);
    res.status(200).json(result);
  } catch (error) {
    if (invalidSearch(error, res)) return;
    console.error("Nearby property search error:", error);
    res.status(500).json({ message: "Unable to search nearby properties." });
  }
};

const getLocations = async (_req, res) => {
  try {
    const locations = await getPublicLocations();
    res.status(200).json(locations);
  } catch (error) {
    console.error("Public location retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve property locations." });
  }
};

const getSimilar = async (req, res) => {
  if (!isValidObjectId(req.params.propertyId)) {
    return res.status(400).json({ message: "Invalid property ID." });
  }
  try {
    const properties = await getSimilarProperties(req.params.propertyId);
    if (!properties) {
      return res.status(404).json({ message: "Property not found or unavailable." });
    }
    res.status(200).json({ properties });
  } catch (error) {
    console.error("Similar properties retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve similar properties." });
  }
};

const getHomeDiscovery = async (req, res) => {
  try {
    const [recent, popular, locations, recommendations] = await Promise.all([
      searchProperties({ filters: {}, page: 1, limit: 6, sort: "newest" }),
      searchProperties({ filters: {}, page: 1, limit: 6, sort: "most_popular" }),
      getPublicLocations(),
      req.user?.role === "seeker" ? getRecommendations(req.user._id, 6) : [],
    ]);
    res.status(200).json({
      recent: recent.properties,
      popular: popular.properties,
      locations,
      recommendations,
    });
  } catch (error) {
    console.error("Home discovery retrieval error:", error);
    res.status(500).json({ message: "Unable to retrieve property discoveries." });
  }
};

const getSeekerRecommendations = async (req, res) => {
  try {
    const properties = await getRecommendations(req.user._id, 12);
    res.status(200).json({ properties });
  } catch (error) {
    console.error("Property recommendations error:", error);
    res.status(500).json({ message: "Unable to retrieve recommendations." });
  }
};

module.exports = {
  getPublicProperties,
  getNearby,
  getLocations,
  getSimilar,
  getHomeDiscovery,
  getSeekerRecommendations,
};
