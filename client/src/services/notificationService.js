import API from "./api";

export const getNotifications = async (params = {}) => {
  const response = await API.get("/api/notifications", { params });
  return response.data;
};

export const getUnreadNotificationCount = async () => {
  const response = await API.get("/api/notifications/unread-count");
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await API.patch(`/api/notifications/${id}/read`);
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await API.patch("/api/notifications/read-all");
  return response.data;
};

export const deleteNotification = async (id) => {
  const response = await API.delete(`/api/notifications/${id}`);
  return response.data;
};
