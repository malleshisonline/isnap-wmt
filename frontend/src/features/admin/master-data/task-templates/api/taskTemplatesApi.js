import { api } from "../../../../../lib/axios";

const URL = "/master-data/task-templates";

export const getTaskTemplates = async () => (await api.get(URL)).data.services;

export const getTaskTemplate = async (serviceId) => (await api.get(`${URL}/services/${serviceId}`)).data.service;

// Adds a task, or replaces an existing one when taskId is given
export const saveTask = async ({ serviceId, taskId, payload }) =>
  (taskId
    ? await api.patch(`${URL}/tasks/${taskId}`, payload)
    : await api.post(`${URL}/services/${serviceId}/tasks`, payload)).data.task;

export const updateTaskStatus = async ({ taskId, status }) =>
  (await api.patch(`${URL}/tasks/${taskId}/status`, { status })).data.task;

export const deleteTask = (taskId) => api.delete(`${URL}/tasks/${taskId}`);

// Deletes every task in the service's template
export const deleteTemplate = (serviceId) => api.delete(`${URL}/services/${serviceId}`);
