import API from "./api";

export const requestAppointment = async (propertyId, data) => {
  const response = await API.post(
    `/api/appointments/property/${propertyId}`,
    data
  );
  return response.data;
};

export const getMyAppointments = async () => {
  const response = await API.get("/api/appointments/my");
  return response.data;
};

export const getReceivedAppointments = async () => {
  const response = await API.get("/api/appointments/received");
  return response.data;
};

export const getAppointment = async (id) => {
  const response = await API.get(`/api/appointments/${id}`);
  return response.data;
};

export const respondToAppointment = async (id, data) => {
  const response = await API.patch(`/api/appointments/${id}/respond`, data);
  return response.data;
};

export const respondToAlternative = async (id, action) => {
  const response = await API.patch(`/api/appointments/${id}/alternative`, {
    action,
  });
  return response.data;
};

export const cancelAppointment = async (id, reason = "") => {
  const response = await API.patch(`/api/appointments/${id}/cancel`, {
    reason,
  });
  return response.data;
};

export const completeAppointment = async (id) => {
  const response = await API.patch(`/api/appointments/${id}/complete`);
  return response.data;
};
