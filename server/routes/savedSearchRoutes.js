const express = require("express");
const {
  getSavedSearches,
  getSavedSearch,
  createSavedSearch,
  updateSavedSearch,
  deleteSavedSearch,
  toggleSavedSearchAlert,
} = require("../controllers/savedSearchController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

const router = express.Router();

router.use(protect, authorize("seeker"));
router.route("/")
  .get(getSavedSearches)
  .post(createSavedSearch);
router.route("/:id")
  .get(getSavedSearch)
  .put(updateSavedSearch)
  .delete(deleteSavedSearch);
router.patch("/:id/toggle-alert", toggleSavedSearchAlert);

module.exports = router;
