import API from "./api";

export const requestPasswordReset = async (email) => {
  const response = await API.post("/api/auth/forgot-password", { email });
  return response.data;
};

export const resetPassword = async (token, password) => {
  const response = await API.post("/api/auth/reset-password", {
    token,
    password,
  });
  return response.data;
};
