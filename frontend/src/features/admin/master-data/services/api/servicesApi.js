import { api } from "../../../../../lib/axios";

const URL = "/api/v1/master-data/services";



export const getServices = async (params) =>
  (await api.get(URL, { params })).data;

export const createService = async (payload) =>
  (await api.post(URL, payload)).data;

export const updateService = async ({ id, payload }) =>
  (await api.patch(`${URL}/${id}`, payload)).data;

export const getTeams = async () =>
  (await api.get("/api/v1/teams")).data;
