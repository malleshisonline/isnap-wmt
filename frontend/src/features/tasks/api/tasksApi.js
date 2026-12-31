import { api } from "../../../lib/axios";

const URL = "/tasks";

const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value !== false));

export const getTasks = async (params) => (await api.get(URL, { params: withoutEmpty(params) })).data;

export const getTask = async (id) => (await api.get(`${URL}/${id}`)).data.task;

export const getTaskDocumentLink = async (id, type, download) =>
  (await api.get(`${URL}/${id}/documents/${type}/link`, { params: { download } })).data.data;

export const getTaskProductLink = async (id, submissionId) =>
  (await api.get(`${URL}/${id}/products/${submissionId}/link`)).data.data;

export const getTaskBankAccount = async (id) => (await api.get(`${URL}/${id}/bank-account`)).data.data;

export const getAssignees = async (departmentId) =>
  (await api.get(`${URL}/assignees`, { params: { departmentId } })).data.employees;

export const assignTasks = async (payload) => (await api.post(`${URL}/assign`, payload)).data;

// action: accept, reject, start, progress, complete, comments or cancel
export const runTaskAction = async ({ id, action, body }) => (await api.post(`${URL}/${id}/${action}`, body)).data;

export const addTask = async ({ serviceId, payload }) =>
  (await api.post(`/purchased-services/${serviceId}/tasks`, payload)).data.task;
