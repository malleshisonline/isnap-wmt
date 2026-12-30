import { api } from "../../../lib/axios";

const URL = "/tasks";

const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value !== false));

export const getTasks = async (params) => (await api.get(URL, { params: withoutEmpty(params) })).data;

export const getTask = async (id) => (await api.get(`${URL}/${id}`)).data.task;

export const getAssignees = async (departmentId) =>
  (await api.get(`${URL}/assignees`, { params: { departmentId } })).data.employees;

export const assignTasks = async (payload) => (await api.post(`${URL}/assign`, payload)).data;

// action: accept, reject, start, progress, complete, comments or cancel
export const runTaskAction = async ({ id, action, body }) => (await api.post(`${URL}/${id}/${action}`, body)).data;

export const addTask = async ({ serviceId, payload }) =>
  (await api.post(`/purchased-services/${serviceId}/tasks`, payload)).data.task;
