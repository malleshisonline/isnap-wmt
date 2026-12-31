import { api } from "../../../lib/axios";

const URL = "/account";

export const getProfile = async () => (await api.get(`${URL}/profile`)).data.data;
export const updateProfile = async (values) => (await api.patch(`${URL}/profile`, values)).data.data;

export const uploadPhoto = async (file) => {
  const form = new FormData();
  form.append("file", file);
  return (await api.put(`${URL}/photo`, form)).data.data;
};
export const removePhoto = async () => (await api.delete(`${URL}/photo`)).data.data;

export const changePassword = async ({ currentPassword, newPassword }) => {
  await api.post(`${URL}/change-password`, { currentPassword, newPassword });
};
