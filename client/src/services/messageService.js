import API from "./api";

export const getConversations = async (params = {}) => {
  const response = await API.get("/api/messages/conversations", { params });
  return response.data;
};

export const getMessages = async (inquiryId, params = {}) => {
  const response = await API.get(`/api/messages/${inquiryId}`, { params });
  return response.data;
};

export const sendMessage = async (inquiryId, message) => {
  const response = await API.post(`/api/messages/${inquiryId}`, { message });
  return response.data;
};

export const markMessagesRead = async (inquiryId) => {
  const response = await API.patch(`/api/messages/${inquiryId}/read`);
  return response.data;
};

export const getUnreadMessageCount = async () => {
  const response = await API.get("/api/messages/unread-count");
  return response.data;
};
