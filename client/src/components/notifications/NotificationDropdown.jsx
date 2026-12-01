import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import {
  getNotifications,
  markNotificationRead,
} from "../../services/notificationService";
import {
  formatRelativeTime,
  getNotificationPath,
} from "../../utils/notificationFormat";

const NotificationDropdown = () => {
  const navigate = useNavigate();
  const {
    notificationRevision,
    refreshUnreadCounts,
    unreadCounts,
  } = useSocket();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;

    let active = true;
    const loadNotifications = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await getNotifications({ limit: 6 });
        if (active) setNotifications(response.notifications || []);
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load notifications."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadNotifications();
    return () => {
      active = false;
    };
  }, [notificationRevision, open]);

  const openNotification = async (notification) => {
    try {
      if (!notification.isRead) {
        await markNotificationRead(notification._id);
        setNotifications((previous) =>
          previous.map((item) =>
            item._id === notification._id
              ? { ...item, isRead: true }
              : item
          )
        );
        await refreshUnreadCounts();
      }
      setOpen(false);
      navigate(getNotificationPath(notification));
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to open this notification."
      );
    }
  };

  const count = unreadCounts.notifications;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications${count ? `, ${count} unread` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"
          />
        </svg>
        {count > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-orange-500 px-1 text-center text-[10px] font-bold leading-5 text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <section className="absolute right-0 z-[1100] mt-3 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="font-bold text-slate-900">Notifications</h2>
            <span className="text-xs text-slate-500">
              {count} unread
            </span>
          </header>

          {error && (
            <p role="alert" className="px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {loading ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              Loading notifications...
            </p>
          ) : notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              You’re all caught up.
            </p>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              {notifications.map((notification) => (
                <button
                  type="button"
                  key={notification._id}
                  onClick={() => openNotification(notification)}
                  className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                    notification.isRead ? "bg-white" : "bg-blue-50/60"
                  }`}
                >
                  <span className="flex items-start gap-2">
                    {!notification.isRead && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-orange-500" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-slate-900">
                        {notification.title}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-sm text-slate-600">
                        {notification.message}
                      </span>
                      <span className="mt-1 block text-xs text-slate-400">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <footer className="border-t border-slate-100 px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
              className="text-sm font-semibold text-blue-700 hover:underline"
            >
              View All Notifications
            </button>
          </footer>
        </section>
      )}
    </div>
  );
};

export default NotificationDropdown;
