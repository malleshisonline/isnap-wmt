import { api } from "../../../../lib/axios";

export const getRoles = async (params) => (await api.get("roles", { params })).data.roles;
export const getRole = async (id) => (await api.get(`roles/${id}`)).data.role;
export const createRole = async (payload) => (await api.post("roles", payload)).data;
export const updateRole = async ({ id, payload }) => (await api.patch(`roles/${id}`, payload)).data;
export const replaceRolePermissions = async ({ id, permissions }) =>
  (await api.put(`roles/${id}/permissions`, { permissions })).data;
export const deleteRole = async (id) => (await api.delete(`roles/${id}`)).data;

export const getPermissionGroups = async () => (await api.get("permissions")).data.groups;
export const createPermission = async (payload) => (await api.post("permissions", payload)).data;
export const updatePermission = async ({ id, payload }) =>
  (await api.patch(`permissions/${id}`, payload)).data;
export const deletePermission = async (id) => (await api.delete(`permissions/${id}`)).data;

export const getAccessUsers = async (params) => (await api.get("access/users", { params })).data;
export const assignUserRole = async ({ userId, appRoleId }) =>
  (await api.put(`access/users/${userId}/role`, { appRoleId })).data;

export const getDepartmentModules = async (departmentId) =>
  (await api.get(`access/departments/${departmentId}/modules`)).data;
export const setDepartmentModules = async ({ departmentId, modules }) =>
  (await api.put(`access/departments/${departmentId}/modules`, { modules })).data;
