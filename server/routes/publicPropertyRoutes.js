
const express = require("express");
const router = express.Router();

const {
  getPublicProperties,
  getNearby,
  getLocations,
  getSimilar,
  getHomeDiscovery,
} = require("../controllers/discoveryController");
const { trackPropertyView } = require("../controllers/propertyViewController");
const { optionalAuth } = require("../middlewares/optionalAuthMiddleware");

router.get("/discovery", optionalAuth, getHomeDiscovery);
router.get("/locations", getLocations);
router.get("/nearby", getNearby);
router.get("/", getPublicProperties);
router.get("/:propertyId/similar", getSimilar);
router.post("/:propertyId/view", optionalAuth, trackPropertyView);

module.exports = router;
