import { api } from "../../../../../lib/axios";

const URL = "/master-data/services";
const PLANS_URL = "/master-data/plans";

export const getServices = async (params) =>
  (await api.get(URL, { params })).data;

export const getService = async (id) =>
  (await api.get(`${URL}/${id}`)).data.service;

export const createService = async (payload) =>
  (await api.post(URL, payload)).data.service;

export const updateService = async ({ id, payload }) =>
  (await api.patch(`${URL}/${id}`, payload)).data.service;

export const updateServiceStatus = async ({ id, status }) =>
  (await api.patch(`${URL}/${id}/status`, { status })).data.service;

export const saveServiceMarketplaces = async ({ id, payload }) =>
  (await api.put(`${URL}/${id}/marketplaces`, payload)).data.service;

// Creates a plan, or replaces an existing one when planId is given
export const savePlan = async ({ serviceId, planId, payload }) =>
  (planId
    ? await api.patch(`${PLANS_URL}/${planId}`, payload)
    : await api.post(`${URL}/${serviceId}/plans`, payload)).data.plan;

export const updatePlanStatus = async ({ planId, status }) =>
  (await api.patch(`${PLANS_URL}/${planId}/status`, { status })).data.plan;

export const previewServicePrice = async ({ id, payload }) =>
  (await api.post(`${URL}/${id}/price-preview`, payload)).data;
