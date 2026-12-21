import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as accessApi from "../api/accessApi";

const KEYS = ["roles", "role", "permission-groups", "access-users", "department-modules", "me"];

const useAccessMutation = (mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] })),
  });
};

export const useRoles = (params = {}) =>
  useQuery({ queryKey: ["roles", params], queryFn: () => accessApi.getRoles(params) });

export const useRole = (id) =>
  useQuery({ queryKey: ["role", id], queryFn: () => accessApi.getRole(id), enabled: !!id });

export const usePermissionGroups = () =>
  useQuery({ queryKey: ["permission-groups"], queryFn: accessApi.getPermissionGroups });

export const useAccessUsers = (params) =>
  useQuery({
    queryKey: ["access-users", params],
    queryFn: () => accessApi.getAccessUsers(params),
    placeholderData: keepPreviousData,
  });

export const useDepartmentModules = (departmentId) =>
  useQuery({
    queryKey: ["department-modules", departmentId],
    queryFn: () => accessApi.getDepartmentModules(departmentId),
    enabled: !!departmentId,
  });

export const useCreateRole = () => useAccessMutation(accessApi.createRole);
export const useUpdateRole = () => useAccessMutation(accessApi.updateRole);
export const useReplaceRolePermissions = () => useAccessMutation(accessApi.replaceRolePermissions);
export const useDeleteRole = () => useAccessMutation(accessApi.deleteRole);

export const useCreatePermission = () => useAccessMutation(accessApi.createPermission);
export const useUpdatePermission = () => useAccessMutation(accessApi.updatePermission);
export const useDeletePermission = () => useAccessMutation(accessApi.deletePermission);

export const useAssignUserRole = () => useAccessMutation(accessApi.assignUserRole);
export const useSetDepartmentModules = () => useAccessMutation(accessApi.setDepartmentModules);
