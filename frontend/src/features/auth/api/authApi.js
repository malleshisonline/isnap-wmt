

import { api } from "../../../lib/axios";

const AUTH = "/api/v1/auth";

export const loginUser = async ({ email, password }) => {
  const response = await api.post("/api/v1/auth/login", {
    email,
    password,
  });

  return response.data;
};
export const getCurrentUser = async () => {
  const response = await api.get("/api/v1/auth/me", { skipAuthRedirect: true });
  return response.data;
};

export const logoutUser = async () => {
  const response = await api.post("/api/v1/auth/logout");
  return response.data;
};

export const forgotPassword = async ({ email }) =>
  (await api.post("/api/v1/auth/forgot-password", { email })).data;

export const resetPassword = async ({ token, newPassword }) =>
  (await api.post("/api/v1/auth/reset-password", { token, newPassword })).data;

// -> { valid: true, user: { name, email, role } }
export const verifyInvitation = async (token) =>
  (await api.get(`${AUTH}/verify-invitation`, { params: { token } })).data;

// -> { message, accountStatus }
export const acceptInvitation = async ({ token, password }) =>
  (await api.post(`${AUTH}/accept-invitation`, { token, password })).data;