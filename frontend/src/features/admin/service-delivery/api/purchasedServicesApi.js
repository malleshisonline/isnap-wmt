import { api } from "../../../../lib/axios";

const URL = "/purchased-services";

const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""));

export const getPurchasedServices = async (params) => (await api.get(URL, { params: withoutEmpty(params) })).data;

export const getPurchasedService = async (id) => (await api.get(`${URL}/${id}`)).data.service;

export const previewTasks = async (id, startDate) =>
  (await api.get(`${URL}/${id}/preview`, { params: { startDate } })).data.preview;

export const setRegularEmployee = async ({ id, scheduleId, employeeId }) =>
  (await api.patch(`${URL}/${id}/schedules/${scheduleId}`, { employeeId })).data.service;

export const generateTasks = async ({ id, startDate }) =>
  (await api.post(`${URL}/${id}/generate`, { startDate })).data.service;
