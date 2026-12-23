import { api } from "../../../../../lib/axios";

const URL = "/master-data/services";

export const getServices = async (params) =>
  (await api.get(URL, { params })).data;

export const createService = async (payload) =>
  (await api.post(URL, payload)).data;

export const updateService = async ({ id, payload }) =>
  (await api.patch(`${URL}/${id}`, payload)).data;

export const updateServiceStatus = async ({ id, status }) =>
  (await api.patch(`${URL}/${id}/status`, { status })).data;

export const previewServicePrice = async ({ id, payload }) =>
  (await api.post(`${URL}/${id}/price-preview`, payload)).data;

export const getTeams = async () =>
  (await api.get("/teams")).data;
