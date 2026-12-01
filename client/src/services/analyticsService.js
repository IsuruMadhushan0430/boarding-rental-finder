import API from "./api";

export const getLandlordOverview = async (period = "30d") => {
  const response = await API.get("/api/analytics/landlord/overview", {
    params: { period },
  });
  return response.data;
};

export const getLandlordProperties = async (period = "30d", page = 1) => {
  const response = await API.get("/api/analytics/landlord/properties", {
    params: { period, page, limit: 20 },
  });
  return response.data;
};

export const getLandlordPropertyAnalytics = async (propertyId, period = "30d") => {
  const response = await API.get(
    `/api/analytics/landlord/properties/${propertyId}`,
    { params: { period } }
  );
  return response.data;
};

export const getAdminAnalytics = async (period = "30d") => {
  const [overview, listings] = await Promise.all([
    API.get("/api/analytics/admin/overview", { params: { period } }),
    API.get("/api/analytics/admin/listings", { params: { period } }),
  ]);
  return { ...overview.data, listings: listings.data };
};
