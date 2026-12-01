import API from "./api";

export const getSavedProperties = async () => {
  const response = await API.get("/api/saved-properties");
  return response.data;
};

export const getSavedPropertyStatus = async (propertyId) => {
  const response = await API.get(`/api/saved-properties/${propertyId}`);
  return response.data;
};

export const saveProperty = async (propertyId) => {
  const response = await API.post(`/api/saved-properties/${propertyId}`);
  return response.data;
};

export const removeSavedProperty = async (propertyId) => {
  const response = await API.delete(`/api/saved-properties/${propertyId}`);
  return response.data;
};
