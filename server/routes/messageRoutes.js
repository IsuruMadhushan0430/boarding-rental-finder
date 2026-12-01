const express = require("express");
const router = express.Router();

const {
  getConversations,
  getMessages,
  sendMessage,
  markMessagesRead,
  getUnreadCount,
} = require("../controllers/messageController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

router.use(protect, authorize("seeker", "landlord"));

router.get("/conversations", getConversations);
router.get("/unread-count", getUnreadCount);
router.post("/:inquiryId", sendMessage);
router.get("/:inquiryId", getMessages);
router.patch("/:inquiryId/read", markMessagesRead);

module.exports = router;
