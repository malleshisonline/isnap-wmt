import { api } from "../../../../../lib/axios";

const URL = "/api/v1/master-data/states";

export const getStates = async (params) =>
  (await api.get(URL, { params })).data;

export const createState = async (payload) =>
  (await api.post(URL, payload)).data;

export const updateState = async ({ id, payload }) =>
  (await api.patch(`${URL}/${id}`, payload)).data;

export const deleteState = async (id) =>
  (await api.delete(`${URL}/${id}`)).data;
