const express = require("express");
const router = express.Router();
const {
  createAppointment,
  getMyAppointments,
  getReceivedAppointments,
  getAppointmentDetails,
  respondToAppointment,
  respondToAlternative,
  cancelAppointment,
  completeAppointment,
} = require("../controllers/appointmentController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

router.post(
  "/property/:propertyId",
  protect,
  authorize("seeker"),
  createAppointment
);
router.get("/my", protect, authorize("seeker"), getMyAppointments);
router.get(
  "/received",
  protect,
  authorize("landlord"),
  getReceivedAppointments
);
router.patch(
  "/:id/respond",
  protect,
  authorize("landlord"),
  respondToAppointment
);
router.patch(
  "/:id/alternative",
  protect,
  authorize("seeker"),
  respondToAlternative
);
router.patch(
  "/:id/cancel",
  protect,
  authorize("seeker"),
  cancelAppointment
);
router.patch(
  "/:id/complete",
  protect,
  authorize("landlord"),
  completeAppointment
);
router.get(
  "/:id",
  protect,
  authorize("seeker", "landlord"),
  getAppointmentDetails
);

module.exports = router;
