import { api } from "../../../../../lib/axios";

export const uploadFile = async (file, type) => {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("type", type);

  const { data } = await api.post(`/uploads/${type}`, formData);

  return data;
};

export const fileUrl = (url) => (url && url.startsWith("/") ? new URL(url, api.defaults.baseURL).href : url);