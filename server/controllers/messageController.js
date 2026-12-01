const Message = require("../models/Message");
const Inquiry = require("../models/Inquiry");
const User = require("../models/User");
const { isValidObjectId } = require("../utils/idValidation");
const {
  findParticipantInquiry,
  markConversationRead,
} = require("../services/conversationService");
const { createNotification } = require("../services/notificationService");
const {
  emitToUser,
  emitToConversation,
  emitUnreadCounts,
} = require("../realtime/socketServer");

const getPagination = (query) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 50);

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 2
  ) {
    return null;
  }

  return { page, limit: Math.min(limit, 50) };
};

const getUnreadMessageCount = async (user) => {
  const [unreadMessages, unreadInitialInquiries] = await Promise.all([
    Message.countDocuments({ receiver: user._id, isRead: false }),
    user.role === "landlord"
      ? Inquiry.countDocuments({
          landlord: user._id,
          initialMessageReadAt: null,
        })
      : Promise.resolve(0),
  ]);

  return unreadMessages + unreadInitialInquiries;
};

const getConversations = async (req, res) => {
  try {
    const filter =
      req.user.role === "seeker"
        ? { seeker: req.user._id }
        : { landlord: req.user._id };
    const pagination = getPagination(req.query);

    if (!pagination) {
      return res.status(400).json({ message: "Invalid pagination values." });
    }

    const skip = (pagination.page - 1) * pagination.limit;
    const [inquiries, total] = await Promise.all([
      Inquiry.find(filter)
        .populate("property", "title images location")
        .populate("property.images", "_id filename contentType size")
        .populate("seeker", "name")
        .populate("landlord", "name")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pagination.limit),
      Inquiry.countDocuments(filter),
    ]);

    const inquiryIds = inquiries.map((inquiry) => inquiry._id);
    const [latestMessages, unreadGroups] = inquiryIds.length
      ? await Promise.all([
          Message.aggregate([
            { $match: { inquiry: { $in: inquiryIds } } },
            { $sort: { createdAt: -1, _id: -1 } },
            {
              $group: {
                _id: "$inquiry",
                latest: { $first: "$$ROOT" },
              },
            },
          ]),
          Message.aggregate([
            {
              $match: {
                inquiry: { $in: inquiryIds },
                receiver: req.user._id,
                isRead: false,
              },
            },
            { $group: { _id: "$inquiry", count: { $sum: 1 } } },
          ]),
        ])
      : [[], []];

    const senderIds = [
      ...new Set(latestMessages.map((item) => item.latest.sender.toString())),
    ];
    const senders = senderIds.length
      ? await User.find({ _id: { $in: senderIds } })
          .select("name")
          .lean()
      : [];
    const senderNames = new Map(
      senders.map((sender) => [sender._id.toString(), sender.name])
    );
    const latestByInquiry = new Map(
      latestMessages.map((item) => [
        item._id.toString(),
        {
          ...item.latest,
          sender: {
            _id: item.latest.sender,
            name: senderNames.get(item.latest.sender.toString()) || "User",
          },
        },
      ])
    );
    const unreadByInquiry = new Map(
      unreadGroups.map((item) => [item._id.toString(), item.count])
    );

    const conversations = inquiries.map((inquiry) => {
      const inquiryId = inquiry._id.toString();
      const seeker = inquiry.seeker;
      const landlord = inquiry.landlord;
      const isLandlord = req.user.role === "landlord";
      const initialMessageIsUnread =
        isLandlord && !inquiry.initialMessageReadAt;
      const lastMessage = latestByInquiry.get(inquiryId) || {
        _id: `initial-${inquiryId}`,
        message: inquiry.message,
        sender: {
          _id: seeker?._id,
          name: inquiry.name || seeker?.name || "Seeker",
        },
        createdAt: inquiry.createdAt,
        isRead: Boolean(inquiry.initialMessageReadAt),
        isInitial: true,
      };

      return {
        _id: inquiry._id,
        property: inquiry.property,
        otherParticipant: isLandlord
          ? { _id: seeker?._id, name: seeker?.name || inquiry.name }
          : { _id: landlord?._id, name: landlord?.name || "Landlord" },
        name: isLandlord ? inquiry.name : undefined,
        phone: isLandlord ? inquiry.phone : undefined,
        status: inquiry.status,
        createdAt: inquiry.createdAt,
        updatedAt: inquiry.updatedAt,
        lastMessage,
        unreadCount:
          (unreadByInquiry.get(inquiryId) || 0) +
          Number(initialMessageIsUnread),
      };
    });

    res.status(200).json({
      conversations,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    });
  } catch (error) {
    console.error("Conversation list error:", error);
    res.status(500).json({ message: "Unable to retrieve conversations." });
  }
};

const getMessages = async (req, res) => {
  try {
    const { inquiryId } = req.params;
    if (!isValidObjectId(inquiryId)) {
      return res.status(400).json({ message: "Invalid inquiry ID." });
    }

    const pagination = getPagination(req.query);
    if (!pagination) {
      return res.status(400).json({ message: "Invalid pagination values." });
    }

    const inquiry = await findParticipantInquiry(inquiryId, req.user._id);
    if (!inquiry) {
      return res.status(404).json({ message: "Conversation not found." });
    }

    await inquiry.populate([
      { path: "property", select: "title location images" },
      { path: "property.images", select: "_id filename contentType size" },
      { path: "seeker", select: "name" },
      { path: "landlord", select: "name" },
    ]);

    const totalStoredMessages = await Message.countDocuments({
      inquiry: inquiry._id,
    });
    const totalMessages = totalStoredMessages + 1;
    const pageSkip =
      pagination.page === 1
        ? 0
        : pagination.limit - 1 + (pagination.page - 2) * pagination.limit;
    const pageLimit =
      pagination.page === 1 ? pagination.limit - 1 : pagination.limit;

    const storedMessages = await Message.find({ inquiry: inquiry._id })
      .sort({ createdAt: -1, _id: -1 })
      .skip(pageSkip)
      .limit(pageLimit)
      .populate("sender", "name role")
      .populate("receiver", "name role")
      .lean();

    const messages = storedMessages.reverse();
    if (pagination.page === 1) {
      messages.unshift({
        _id: `initial-${inquiry._id}`,
        inquiry: inquiry._id,
        sender: {
          _id: inquiry.seeker?._id,
          name: inquiry.name || inquiry.seeker?.name || "Seeker",
          role: "seeker",
        },
        receiver: {
          _id: inquiry.landlord?._id,
          name: inquiry.landlord?.name || "Landlord",
          role: "landlord",
        },
        message: inquiry.message,
        isRead: Boolean(inquiry.initialMessageReadAt),
        readAt: inquiry.initialMessageReadAt,
        createdAt: inquiry.createdAt,
        isInitial: true,
      });
    }

    const isLandlord = req.user.role === "landlord";
    const conversation = {
      _id: inquiry._id,
      status: inquiry.status,
      property: inquiry.property,
      otherParticipant: isLandlord
        ? {
            _id: inquiry.seeker?._id,
            name: inquiry.seeker?.name || inquiry.name,
          }
        : {
            _id: inquiry.landlord?._id,
            name: inquiry.landlord?.name || "Landlord",
          },
    };

    res.status(200).json({
      conversation,
      messages,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: totalMessages,
        totalPages: Math.ceil(totalMessages / pagination.limit),
        hasMore: pagination.page < Math.ceil(totalMessages / pagination.limit),
      },
    });
  } catch (error) {
    console.error("Message history error:", error);
    res.status(500).json({ message: "Unable to retrieve messages." });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { inquiryId } = req.params;
    const text =
      typeof req.body?.message === "string" ? req.body.message.trim() : "";

    if (!isValidObjectId(inquiryId)) {
      return res.status(400).json({ message: "Invalid inquiry ID." });
    }
    if (!text) {
      return res.status(400).json({ message: "Message cannot be empty." });
    }
    if (text.length > 3000) {
      return res.status(400).json({
        message: "Message cannot exceed 3000 characters.",
      });
    }

    const inquiry = await findParticipantInquiry(inquiryId, req.user._id);
    if (!inquiry) {
      return res.status(404).json({ message: "Conversation not found." });
    }
    if (inquiry.status === "Closed") {
      return res.status(409).json({
        message: "This conversation is closed and cannot receive messages.",
      });
    }

    const receiverId =
      inquiry.seeker.toString() === req.user._id.toString()
        ? inquiry.landlord
        : inquiry.seeker;
    const savedMessage = await Message.create({
      inquiry: inquiry._id,
      sender: req.user._id,
      receiver: receiverId,
      message: text,
    });
    inquiry.updatedAt = savedMessage.createdAt;
    await inquiry.save();
    await savedMessage.populate([
      { path: "sender", select: "name role" },
      { path: "receiver", select: "name role" },
    ]);

    let notificationWarning = "";
    try {
      await createNotification({
        recipient: receiverId,
        sender: req.user._id,
        type: "NEW_MESSAGE",
        title: "New message",
        message: `${savedMessage.sender.name} sent you a message.`,
        relatedInquiry: inquiry._id,
        relatedProperty: inquiry.property,
        relatedMessage: savedMessage._id,
      });
    } catch (error) {
      console.error("New message notification creation error:", error);
      notificationWarning =
        "Message sent, but its notification could not be saved.";
      emitUnreadCounts(receiverId).catch((countError) => {
        console.error("Message unread count update error:", countError);
      });
    }

    const message = savedMessage.toObject();
    emitToConversation(inquiryId, "new_message", message);
    emitToUser(receiverId, "conversation_updated", { inquiryId });
    emitToUser(req.user._id, "conversation_updated", { inquiryId });

    res.status(201).json({
      message,
      warning: notificationWarning || undefined,
    });
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({ message: "Unable to send message." });
  }
};

const markMessagesRead = async (req, res) => {
  try {
    const { inquiryId } = req.params;
    if (!isValidObjectId(inquiryId)) {
      return res.status(400).json({ message: "Invalid inquiry ID." });
    }

    const inquiry = await findParticipantInquiry(inquiryId, req.user._id);
    if (!inquiry) {
      return res.status(404).json({ message: "Conversation not found." });
    }

    const initialMessageWasUnread =
      req.user.role === "landlord" && !inquiry.initialMessageReadAt;
    const result = await markConversationRead(inquiry, req.user._id);
    const event = {
      inquiryId,
      readerId: req.user._id.toString(),
      readAt: result.readAt,
    };
    emitToConversation(inquiryId, "message_read", event);
    await emitUnreadCounts(req.user._id);

    res.status(200).json({
      message: "Messages marked as read.",
      messagesMarkedRead: result.modifiedCount,
      initialMessageMarkedRead: initialMessageWasUnread,
    });
  } catch (error) {
    console.error("Mark messages read error:", error);
    res.status(500).json({ message: "Unable to mark messages as read." });
  }
};

const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await getUnreadMessageCount(req.user);
    res.status(200).json({ unreadCount });
  } catch (error) {
    console.error("Unread message count error:", error);
    res.status(500).json({ message: "Unable to retrieve unread message count." });
  }
};

module.exports = {
  getConversations,
  getMessages,
  sendMessage,
  markMessagesRead,
  getUnreadCount,
};
