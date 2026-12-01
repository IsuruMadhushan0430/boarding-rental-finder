import API from "./api";

const savedSearchPath = "/api/saved-searches";

export const createSavedSearch = async (data) => {
  const response = await API.post(savedSearchPath, data);
  return response.data;
};

export const getSavedSearches = async () => {
  const response = await API.get(savedSearchPath);
  return response.data;
};

export const getSavedSearch = async (id) => {
  const response = await API.get(`${savedSearchPath}/${id}`);
  return response.data;
};

export const updateSavedSearch = async (id, data) => {
  const response = await API.put(`${savedSearchPath}/${id}`, data);
  return response.data;
};

export const deleteSavedSearch = async (id) => {
  const response = await API.delete(`${savedSearchPath}/${id}`);
  return response.data;
};

export const toggleSavedSearchAlert = async (id) => {
  const response = await API.patch(`${savedSearchPath}/${id}/toggle-alert`);
  return response.data;
};

export const getSearchResultsPath = (filters = {}) => {
  const params = new URLSearchParams();
  for (const key of [
    "search",
    "city",
    "district",
    "minPrice",
    "maxPrice",
    "propertyType",
    "roomType",
    "genderPreference",
    "minAvailableRooms",
    "verifiedLandlordOnly",
    "recentDays",
    "sort",
  ]) {
    if (filters[key] !== undefined && filters[key] !== "") {
      params.set(key, filters[key]);
    }
  }
  for (const facility of filters.facilities || []) {
    params.append("facilities", facility);
  }
  return `/properties?${params.toString()}`;
};
