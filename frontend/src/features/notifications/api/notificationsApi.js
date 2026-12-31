import { api } from "../../../lib/axios";

const URL = "/notifications";

export const getLatest = async () => (await api.get(`${URL}/latest`)).data.data;
export const getNotifications = async (params) => (await api.get(URL, { params })).data;
export const markRead = async (id) => { await api.post(`${URL}/${id}/read`); };
export const markAllRead = async () => { await api.post(`${URL}/read-all`); };
