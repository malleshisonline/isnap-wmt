

import { api } from "../../../lib/axios";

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