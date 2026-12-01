const express = require("express");
const {
  getDiscoveryPreferences,
  updateDiscoveryPreferences,
} = require("../controllers/discoveryPreferenceController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(protect, authorize("seeker"));
router.route("/")
  .get(getDiscoveryPreferences)
  .put(updateDiscoveryPreferences);

module.exports = router;
