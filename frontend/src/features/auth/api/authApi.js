import { api } from "../../../lib/axios";

const AUTH = "/auth";

// skipAuthRedirect: these calls can return 401 as a normal answer (wrong password,
// not logged in, expired token), so the 401 interceptor in lib/axios.js must not
// redirect; the calling page shows its own message instead.
const noRedirect = { skipAuthRedirect: true };

export const loginUser = async ({ email, password }) => {
  const response = await api.post(`${AUTH}/login`, { email, password }, noRedirect);
  return response.data;
};

// Cache key of the { user, access } answer. AuthContext fills it from the login response,
// usePermissions reads it.
export const meQueryKey = (userId) => ["me", userId];

export const getCurrentUser = async () => {
  const response = await api.get(`${AUTH}/me`, noRedirect);
  return response.data;
};

export const logoutUser = async () => {
  // Session may already be gone; the caller redirects to /login itself.
  const response = await api.post(`${AUTH}/logout`, null, noRedirect);
  return response.data;
};

export const forgotPassword = async ({ email }) =>
  (await api.post(`${AUTH}/forgot-password`, { email }, noRedirect)).data;

export const resetPassword = async ({ token, newPassword }) =>
  (await api.post(`${AUTH}/reset-password`, { token, newPassword }, noRedirect)).data;

// -> { valid: true, user: { name, email, role } }
export const verifyInvitation = async (token) =>
  (await api.get(`${AUTH}/verify-invitation`, { params: { token }, ...noRedirect })).data;

// -> { message, accountStatus }
export const acceptInvitation = async ({ token, password }) =>
  (await api.post(`${AUTH}/accept-invitation`, { token, password }, noRedirect)).data;
