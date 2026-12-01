const Notification = require("../models/Notification");
const { isValidObjectId } = require("../utils/idValidation");
const {
  emitToUser,
  emitUnreadCounts,
} = require("../realtime/socketServer");

const getNotifications = async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    const filter = req.query.filter || "all";

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      !["all", "read", "unread"].includes(filter)
    ) {
      return res.status(400).json({ message: "Invalid notification filters." });
    }

    const query = { recipient: req.user._id };
    if (filter === "read") query.isRead = true;
    if (filter === "unread") query.isRead = false;

    const pageLimit = Math.min(limit, 50);
    const [notifications, total] = await Promise.all([
      Notification.find(query)
        .select("-recipient -__v")
        .populate("sender", "name")
        .populate("relatedProperty", "title")
        .populate("relatedInquiry", "_id")
        .populate("relatedAppointment", "_id")
        .populate("relatedLandlordVerification", "_id")
        .populate("relatedSavedSearch", "name")
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
      Notification.countDocuments(query),
    ]);

    res.status(200).json({
      notifications,
      pagination: {
        page,
        limit: pageLimit,
        total,
        totalPages: Math.ceil(total / pageLimit),
      },
    });
  } catch (error) {
    console.error("Notification list error:", error);
    res.status(500).json({ message: "Unable to retrieve notifications." });
  }
};

const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });
    res.status(200).json({ unreadCount });
  } catch (error) {
    console.error("Notification unread count error:", error);
    res.status(500).json({ message: "Unable to retrieve unread count." });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid notification ID." });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    ).select("-recipient -__v");

    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    emitToUser(req.user._id, "notification_read", { id });
    await emitUnreadCounts(req.user._id);
    res.status(200).json({ notification });
  } catch (error) {
    console.error("Mark notification read error:", error);
    res.status(500).json({ message: "Unable to mark notification as read." });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    await emitUnreadCounts(req.user._id);
    res.status(200).json({
      message: "Notifications marked as read.",
      updatedCount: result.modifiedCount || 0,
    });
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    res.status(500).json({ message: "Unable to mark notifications as read." });
  }
};

const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid notification ID." });
    }

    const notification = await Notification.findOneAndDelete({
      _id: id,
      recipient: req.user._id,
    }).select("-recipient -__v");

    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    emitToUser(req.user._id, "notification_deleted", { id });
    await emitUnreadCounts(req.user._id);
    res.status(200).json({ message: "Notification deleted." });
  } catch (error) {
    console.error("Delete notification error:", error);
    res.status(500).json({ message: "Unable to delete notification." });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
};
