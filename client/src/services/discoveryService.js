import API from "./api";

export const getDiscoveryPreferences = async () => {
  const response = await API.get("/api/discovery-preferences");
  return response.data;
};

export const saveDiscoveryPreferences = async (preferences) => {
  const response = await API.put("/api/discovery-preferences", preferences);
  return response.data;
};

export const getRecommendations = async () => {
  const response = await API.get("/api/recommendations");
  return response.data;
};

export const getHomeDiscovery = async () => {
  const response = await API.get("/api/public/properties/discovery");
  return response.data;
};

export const getPropertyLocations = async () => {
  const response = await API.get("/api/public/properties/locations");
  return response.data;
};
