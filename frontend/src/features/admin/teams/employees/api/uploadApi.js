import { api } from "../../../../../lib/axios";

export const uploadFile = async (file, type, basePath = "/uploads", client = api) => {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("type", type);

  const { data } = await client.post(`${basePath}/${type}`, formData);

  return data;
};

export const fileUrl = (url) => (url && url.startsWith("/") ? new URL(url, api.defaults.baseURL).href : url);