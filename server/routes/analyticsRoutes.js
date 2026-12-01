const express = require("express");
const router = express.Router();
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");
const controller = require("../controllers/analyticsController");

router.use(protect);

router.get(
  "/landlord/overview",
  authorize("landlord"),
  controller.getLandlordOverview
);
router.get(
  "/landlord/properties",
  authorize("landlord"),
  controller.getLandlordProperties
);
router.get(
  "/landlord/properties/:propertyId",
  authorize("landlord"),
  controller.getLandlordPropertyAnalytics
);
router.get(
  "/landlord/trends",
  authorize("landlord"),
  controller.getLandlordTrends
);
router.get(
  "/admin/overview",
  authorize("admin"),
  controller.getAdminOverview
);
router.get(
  "/admin/listings",
  authorize("admin"),
  controller.getAdminListingBreakdown
);

module.exports = router;
