import API from "./api";

export const getAuditLogs = async (filters = {}) => {
  const response = await API.get("/api/admin/audit-logs", {
    params: filters,
  });
  return response.data;
};
