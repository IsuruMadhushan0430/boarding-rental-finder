import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { getUnreadMessageCount } from "../services/messageService";
import { getUnreadNotificationCount } from "../services/notificationService";

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const socketUrl = new URL(
    import.meta.env.VITE_API_URL || window.location.origin,
    window.location.origin
  ).origin;
  const token = user ? sessionStorage.getItem("token") : null;
  const socket = useMemo(
    () =>
      io(socketUrl, {
        autoConnect: false,
        auth: { token },
      }),
    [socketUrl, token]
  );
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [unreadCounts, setUnreadCounts] = useState({
    messages: 0,
    notifications: 0,
  });
  const [notificationRevision, setNotificationRevision] = useState(0);
  const [conversationRevision, setConversationRevision] = useState(0);

  const refreshUnreadCounts = useCallback(async () => {
    if (!user) return;

    try {
      const [messages, notifications] = await Promise.all([
        getUnreadMessageCount(),
        getUnreadNotificationCount(),
      ]);
      setUnreadCounts({
        messages: messages.unreadCount,
        notifications: notifications.unreadCount,
      });
    } catch (error) {
      console.error("Unread count refresh error:", error);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      socket.disconnect();
      return undefined;
    }

    if (!token) return undefined;

    const onConnect = () => {
      setConnected(true);
      setConnectionError("");
      refreshUnreadCounts();
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (error) => {
      setConnected(false);
      setConnectionError(error.message || "Unable to connect to chat.");
    };
    const onUnreadCountUpdated = (counts) => {
      setUnreadCounts({
        messages: counts.messages || 0,
        notifications: counts.notifications || 0,
      });
    };
    const onNotificationChanged = () =>
      setNotificationRevision((revision) => revision + 1);
    const onConversationChanged = () =>
      setConversationRevision((revision) => revision + 1);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("unread_count_updated", onUnreadCountUpdated);
    socket.on("new_notification", onNotificationChanged);
    socket.on("notification_read", onNotificationChanged);
    socket.on("notification_deleted", onNotificationChanged);
    socket.on("conversation_updated", onConversationChanged);
    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("unread_count_updated", onUnreadCountUpdated);
      socket.off("new_notification", onNotificationChanged);
      socket.off("notification_read", onNotificationChanged);
      socket.off("notification_deleted", onNotificationChanged);
      socket.off("conversation_updated", onConversationChanged);
      socket.disconnect();
    };
  }, [refreshUnreadCounts, socket, token, user]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      connectionError,
      conversationRevision,
      unreadCounts: user ? unreadCounts : { messages: 0, notifications: 0 },
      notificationRevision,
      refreshUnreadCounts,
    }),
    [
      connected,
      connectionError,
      conversationRevision,
      notificationRevision,
      refreshUnreadCounts,
      socket,
      unreadCounts,
      user,
    ]
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
};

// The provider and its context hook intentionally share this module.
// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error("useSocket must be used within a SocketProvider.");
  }
  return context;
};
