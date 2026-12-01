import API from "./api";

export const getMyVerification = async () => {
  const response = await API.get("/api/landlord-verification/me");
  return response.data;
};

export const submitVerification = async (formData) => {
  const response = await API.post("/api/landlord-verification/me", formData);
  return response.data;
};

export const getVerifications = async ({ page = 1, status = "" } = {}) => {
  const response = await API.get("/api/landlord-verification/admin", {
    params: { page, limit: 20, ...(status ? { status } : {}) },
  });
  return response.data;
};

export const getVerification = async (id) => {
  const response = await API.get(`/api/landlord-verification/admin/${id}`);
  return response.data;
};

export const reviewVerification = async (id, decision) => {
  const response = await API.patch(
    `/api/landlord-verification/admin/${id}/review`,
    decision
  );
  return response.data;
};

export const getVerificationDocument = async (
  verificationId,
  documentId
) => {
  const response = await API.get(
    `/api/landlord-verification/${verificationId}/documents/${documentId}`,
    { responseType: "blob" }
  );
  return response.data;
};
