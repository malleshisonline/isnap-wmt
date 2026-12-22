import asyncHandler from '../../../utils/asyncHandler.js';
import {
  createRoleService,
  deleteRoleService,
  getRoleService,
  listRolesService,
  replaceRolePermissionsService,
  updateRoleService,
} from './roles.service.js';
import {
  createPermissionService,
  deletePermissionService,
  listModulesService,
  listPermissionsService,
  updatePermissionService,
} from './permissions.service.js';
import {
  assignUserRoleService,
  getDepartmentModulesService,
  getUserEffectivePermissionsService,
  listUsersService,
  setDepartmentModulesService,
} from './access.service.js';

const id = (req) => req.validated.params.id;
const body = (req) => req.validated.body;

export const listRoles = asyncHandler(async (req, res) => {
  const roles = await listRolesService(req.validated.query);
  res.json({ message: 'Roles retrieved successfully.', count: roles.length, roles });
});

export const getRole = asyncHandler(async (req, res) => {
  res.json({ message: 'Role retrieved successfully.', role: await getRoleService(id(req)) });
});

export const createRole = asyncHandler(async (req, res) => {
  const role = await createRoleService(body(req), req.user.id);
  res.status(201).json({ message: 'Role created successfully.', role });
});

export const updateRole = asyncHandler(async (req, res) => {
  const role = await updateRoleService(id(req), body(req), req.user.id);
  res.json({ message: 'Role updated successfully.', role });
});

export const replaceRolePermissions = asyncHandler(async (req, res) => {
  const role = await replaceRolePermissionsService(id(req), body(req).permissions, req.user.id);
  res.json({ message: 'Role permissions updated successfully.', role });
});

export const deleteRole = asyncHandler(async (req, res) => {
  const role = await deleteRoleService(id(req), req.user.id);
  res.json({ message: 'Role deleted successfully.', role });
});

export const listPermissions = asyncHandler(async (req, res) => {
  const groups = await listPermissionsService();
  res.json({ message: 'Permissions retrieved successfully.', groups });
});

export const listModules = asyncHandler(async (req, res) => {
  res.json({ message: 'Modules retrieved successfully.', modules: await listModulesService() });
});

export const createPermission = asyncHandler(async (req, res) => {
  const permission = await createPermissionService(body(req), req.user.id);
  res.status(201).json({ message: 'Permission created successfully.', permission });
});

export const updatePermission = asyncHandler(async (req, res) => {
  const permission = await updatePermissionService(id(req), body(req), req.user.id);
  res.json({ message: 'Permission updated successfully.', permission });
});

export const deletePermission = asyncHandler(async (req, res) => {
  const permission = await deletePermissionService(id(req), req.user.id);
  res.json({ message: 'Permission deleted successfully.', permission });
});

export const listUsers = asyncHandler(async (req, res) => {
  const result = await listUsersService(req.validated.query);
  res.json({ message: 'Users retrieved successfully.', ...result });
});

export const assignUserRole = asyncHandler(async (req, res) => {
  const user = await assignUserRoleService(id(req), body(req).appRoleId, req.user.id);
  res.json({ message: 'Role assigned successfully.', user });
});

export const getUserEffectivePermissions = asyncHandler(async (req, res) => {
  const access = await getUserEffectivePermissionsService(id(req));
  res.json({ message: 'Effective permissions retrieved successfully.', ...access });
});

export const getDepartmentModules = asyncHandler(async (req, res) => {
  const result = await getDepartmentModulesService(id(req));
  res.json({ message: 'Department modules retrieved successfully.', ...result });
});

export const setDepartmentModules = asyncHandler(async (req, res) => {
  const result = await setDepartmentModulesService(id(req), body(req).modules, req.user.id);
  res.json({ message: 'Department modules updated successfully.', ...result });
});
