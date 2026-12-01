const Notification = require("../models/Notification");
const {
  emitToUser,
  emitUnreadCounts,
} = require("../realtime/socketServer");

const createNotification = async (data) => {
  let notification;
  let created = true;
  const uniqueFilter = data.deduplicationKey
    ? { deduplicationKey: data.deduplicationKey }
    : data.relatedMessage
      ? { relatedMessage: data.relatedMessage }
      : null;

  try {
    notification = await Notification.create(data);
  } catch (error) {
    if (error.code !== 11000 || !uniqueFilter) throw error;
    notification = await Notification.findOne(uniqueFilter);
    if (!notification) throw error;
    created = false;
  }

  if (!created) return notification;

  const populatedNotification = await Notification.findById(
    notification._id
  )
    .populate("sender", "name")
    .populate("relatedProperty", "title")
    .populate("relatedLandlordVerification", "_id")
    .lean();

  const eventNotification = {
    _id: populatedNotification._id,
    type: populatedNotification.type,
    title: populatedNotification.title,
    message: populatedNotification.message,
    relatedInquiry: populatedNotification.relatedInquiry,
    relatedAppointment: populatedNotification.relatedAppointment,
    relatedLandlordVerification:
      populatedNotification.relatedLandlordVerification,
    relatedProperty: populatedNotification.relatedProperty,
    relatedSavedSearch: populatedNotification.relatedSavedSearch,
    targetUrl: populatedNotification.targetUrl,
    sender: populatedNotification.sender,
    isRead: populatedNotification.isRead,
    createdAt: populatedNotification.createdAt,
  };

  emitToUser(data.recipient, "new_notification", eventNotification);
  if (
    data.relatedInquiry &&
    data.type !== "NEW_MESSAGE"
  ) {
    emitToUser(data.recipient, "conversation_updated", {
      inquiryId: data.relatedInquiry.toString(),
    });
  }
  emitUnreadCounts(data.recipient).catch((error) => {
    console.error("Notification unread count update error:", error);
  });

  return notification;
};

module.exports = { createNotification };
