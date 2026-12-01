const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Inquiry = require("../models/Inquiry");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const { isValidObjectId } = require("../utils/idValidation");
const { isTokenVersionCurrent } = require("../utils/tokenVersion");
const { markConversationRead } = require("../services/conversationService");

let io;

const userRoom = (userId) => `user:${userId}`;
const conversationRoom = (inquiryId) => `inquiry:${inquiryId}`;

const emitToUser = (userId, event, payload) => {
  if (io) {
    io.to(userRoom(userId)).emit(event, payload);
  }
};

const emitToConversation = (inquiryId, event, payload) => {
  if (io) {
    io.to(conversationRoom(inquiryId)).emit(event, payload);
  }
};

const disconnectUserSockets = (userId) => {
  if (io) {
    io.in(userRoom(userId)).disconnectSockets(true);
  }
};

const emitUnreadCounts = async (userId) => {
  if (!io) return;

  const user = await User.findById(userId).select("role");
  if (!user) return;

  const [unreadMessages, unreadNotifications, unreadInitialInquiries] =
    await Promise.all([
      Message.countDocuments({ receiver: userId, isRead: false }),
      Notification.countDocuments({ recipient: userId, isRead: false }),
      user.role === "landlord"
        ? Inquiry.countDocuments({
            landlord: userId,
            initialMessageReadAt: null,
          })
        : Promise.resolve(0),
    ]);

  emitToUser(userId, "unread_count_updated", {
    messages: unreadMessages + unreadInitialInquiries,
    notifications: unreadNotifications,
  });
};

const initializeSocketServer = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ["GET", "POST"],
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error("Authentication required."));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-password");

      if (!user || !user.isActive) {
        return next(new Error("Authentication required."));
      }
      if (!isTokenVersionCurrent(decoded, user)) {
        return next(new Error("Authentication required."));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error("Invalid or expired token."));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user._id;
    socket.join(userRoom(userId));
    emitUnreadCounts(userId).catch((error) => {
      console.error("Socket unread count error:", error);
    });

    socket.on("join_conversation", async (payload, acknowledge) => {
      const inquiryId =
        typeof payload === "string" ? payload : payload?.inquiryId;
      const reply = typeof acknowledge === "function" ? acknowledge : () => {};

      if (
        !isValidObjectId(inquiryId) ||
        !["seeker", "landlord"].includes(socket.user.role)
      ) {
        reply({ success: false, message: "Invalid conversation." });
        return;
      }

      try {
        const inquiry = await Inquiry.findOne({
          _id: inquiryId,
          $or: [{ seeker: userId }, { landlord: userId }],
        }).select("_id");

        if (!inquiry) {
          reply({ success: false, message: "Conversation not found." });
          return;
        }

        await socket.join(conversationRoom(inquiryId));
        reply({ success: true });
      } catch (error) {
        console.error("Socket conversation join error:", error);
        reply({ success: false, message: "Unable to join conversation." });
      }
    });

    socket.on("leave_conversation", (payload) => {
      const inquiryId =
        typeof payload === "string" ? payload : payload?.inquiryId;
      if (isValidObjectId(inquiryId)) {
        socket.leave(conversationRoom(inquiryId));
      }
    });

    socket.on("mark_read", async (payload, acknowledge) => {
      const inquiryId =
        typeof payload === "string" ? payload : payload?.inquiryId;
      const reply = typeof acknowledge === "function" ? acknowledge : () => {};

      if (
        !isValidObjectId(inquiryId) ||
        !["seeker", "landlord"].includes(socket.user.role)
      ) {
        reply({ success: false, message: "Invalid conversation." });
        return;
      }

      try {
        const inquiry = await Inquiry.findOne({
          _id: inquiryId,
          $or: [{ seeker: userId }, { landlord: userId }],
        });

        if (!inquiry) {
          reply({ success: false, message: "Conversation not found." });
          return;
        }

        const result = await markConversationRead(inquiry, userId);
        emitToConversation(inquiryId, "message_read", {
          inquiryId,
          readerId: userId.toString(),
          readAt: result.readAt,
        });
        await emitUnreadCounts(userId);
        reply({ success: true });
      } catch (error) {
        console.error("Socket mark-read error:", error);
        reply({ success: false, message: "Unable to mark messages as read." });
      }
    });
  });

  return io;
};

module.exports = {
  initializeSocketServer,
  emitToUser,
  emitToConversation,
  emitUnreadCounts,
  disconnectUserSockets,
};
