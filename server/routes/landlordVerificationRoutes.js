const express = require("express");
const {
  getMyVerification,
  submitVerification,
  getAdminVerifications,
  getAdminVerification,
  reviewVerification,
  getVerificationDocument,
} = require("../controllers/landlordVerificationController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");
const {
  uploadVerificationDocuments,
} = require("../middlewares/verificationUploadMiddleware");

const router = express.Router();

router.use(protect);
router.get("/me", authorize("landlord"), getMyVerification);
router.post(
  "/me",
  authorize("landlord"),
  uploadVerificationDocuments,
  submitVerification
);
router.get(
  "/admin",
  authorize("admin"),
  getAdminVerifications
);
router.get(
  "/admin/:id",
  authorize("admin"),
  getAdminVerification
);
router.patch(
  "/admin/:id/review",
  authorize("admin"),
  reviewVerification
);
router.get(
  "/:id/documents/:documentId",
  authorize("landlord", "admin"),
  getVerificationDocument
);

module.exports = router;
