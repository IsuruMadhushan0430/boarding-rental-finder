import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSocket } from "../context/SocketContext";
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService";
import {
  formatRelativeTime,
  getNotificationPath,
} from "../utils/notificationFormat";

const filters = ["all", "unread", "read"];

const Notifications = () => {
  const { notificationRevision, refreshUnreadCounts } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
      const response = await getNotifications({ filter, page, limit: 15 });
      setNotifications(response.notifications || []);
      setPagination(response.pagination || { total: 0, totalPages: 0 });
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load your notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    void Promise.resolve().then(loadNotifications);
  }, [loadNotifications, notificationRevision]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((previous) =>
        previous.map((notification) =>
          notification._id === id
            ? { ...notification, isRead: true }
            : notification
        )
      );
      setSuccess("Notification marked as read.");
      setError("");
      await refreshUnreadCounts();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to mark notification as read."
      );
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          isRead: true,
        }))
      );
      setSuccess("All notifications marked as read.");
      setError("");
      await refreshUnreadCounts();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to mark notifications as read."
      );
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      setNotifications((previous) =>
        previous.filter((notification) => notification._id !== id)
      );
      setPagination((previous) => ({
        ...previous,
        total: Math.max(0, previous.total - 1),
      }));
      setSuccess("Notification deleted.");
      setError("");
      await refreshUnreadCounts();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to delete notification."
      );
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Stay up to date
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Notifications
            </h1>
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={!notifications.some((item) => !item.isRead)}
            className="rounded-xl bg-[#073763] px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mark all as read
          </button>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          {filters.map((value) => (
            <button
              type="button"
              key={value}
              onClick={() => {
                setFilter(value);
                setPage(1);
                setSuccess("");
              }}
              aria-pressed={filter === value}
              className={`rounded-full border px-4 py-2 text-sm font-medium capitalize ${
                filter === value
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {value}
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
            {success}
          </p>
        )}

        {loading ? (
          <p className="rounded-xl bg-white py-12 text-center text-slate-500">
            Loading notifications...
          </p>
        ) : notifications.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-slate-900">
              No {filter === "all" ? "" : `${filter} `}notifications
            </h2>
            <p className="mt-2 text-slate-600">
              Updates about your inquiries and conversations will appear here.
            </p>
          </section>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => (
              <article
                key={notification._id}
                className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
                  notification.isRead
                    ? "border-slate-200 bg-white"
                    : "border-blue-200 bg-blue-50/50"
                }`}
              >
                <div className="flex gap-3">
                  <span
                    className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${
                      notification.isRead ? "bg-slate-300" : "bg-orange-500"
                    }`}
                    aria-label={notification.isRead ? "Read" : "Unread"}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="font-bold text-slate-900">
                        {notification.title}
                      </h2>
                      <time className="text-xs text-slate-500">
                        {formatRelativeTime(notification.createdAt)}
                      </time>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-700">
                      {notification.message}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link
                        to={getNotificationPath(notification)}
                        onClick={() => {
                          if (!notification.isRead) {
                            handleMarkRead(notification._id);
                          }
                        }}
                        className="text-sm font-semibold text-blue-700 hover:underline"
                      >
                        View
                      </Link>
                      {!notification.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(notification._id)}
                          className="text-sm font-medium text-slate-600 hover:underline"
                        >
                          Mark as read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(notification._id)}
                        className="text-sm font-medium text-red-700 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </main>
  );
};

export default Notifications;
