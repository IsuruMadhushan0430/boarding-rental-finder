const express = require("express");
const router = express.Router();

const {
  getSavedProperties,
  getSavedPropertyStatus,
  saveProperty,
  removeSavedProperty,
} = require("../controllers/savedPropertyController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

router.use(protect, authorize("seeker"));

router.get("/", getSavedProperties);
router.get("/:propertyId", getSavedPropertyStatus);
router.post("/:propertyId", saveProperty);
router.delete("/:propertyId", removeSavedProperty);

module.exports = router;
