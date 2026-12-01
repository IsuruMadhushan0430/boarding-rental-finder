const express = require("express");
const { getSeekerRecommendations } = require("../controllers/discoveryController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(protect, authorize("seeker"));
router.get("/", getSeekerRecommendations);

module.exports = router;
