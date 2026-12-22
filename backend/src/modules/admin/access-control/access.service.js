import { prisma } from '../../../config/db.js';
import { ApiError } from '../../../utils/ApiError.js';
import { writeAudit } from '../../../core/audit.js';
import {
  getEffectivePermissions,
  invalidateAccessCache,
  toModuleList,
  toPermissionList,
} from '../../../core/permissions.js';
import { listModulesService } from './permissions.service.js';

const loadAccessUser = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      appRoleId: true,
      appRole: { select: { id: true, name: true, status: true } },
      employee: {
        select: { id: true, departmentId: true, department: { select: { id: true, name: true } } },
      },
    },
  });
  if (!user) throw new ApiError(404, 'User not found');
  return user;
};

export const listUsersService = async ({ search, accountType, page, limit }) => {
  const where = {
    role: accountType ?? { not: 'ADMIN' },
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountStatus: true,
        appRole: { select: { id: true, name: true, status: true } },
        employee: { select: { department: { select: { id: true, name: true } } } },
      },
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users: users.map(({ employee, role, ...u }) => ({
      ...u,
      accountType: role,
      department: employee?.department ?? null,
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};

export const assignUserRoleService = async (userId, appRoleId, actorId) => {
  const user = await loadAccessUser(userId);

  if (user.role === 'ADMIN') {
    throw new ApiError(400, 'Admins always have full access and cannot be given a role');
  }

  if (appRoleId) {
    const role = await prisma.appRole.findUnique({
      where: { id: appRoleId },
      select: { id: true, name: true, accountType: true, status: true },
    });
    if (!role) throw new ApiError(404, 'Role not found');
    if (role.status !== 'ACTIVE') throw new ApiError(400, 'This role is inactive');
    if (role.accountType !== user.role) {
      throw new ApiError(
        400,
        `The "${role.name}" role is for ${role.accountType} accounts, but this user is ${user.role}`,
        { code: 'ACCOUNT_TYPE_MISMATCH' },
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.user.update({
      where: { id: userId },
      data: { appRoleId },
      select: { id: true, name: true, role: true, appRole: { select: { id: true, name: true } } },
    });
    await writeAudit(tx, {
      actorId,
      action: 'USER_ROLE_ASSIGNED',
      entity: 'User',
      entityId: userId,
      before: { appRoleId: user.appRoleId },
      after: { appRoleId },
    });
    return result;
  });

  return updated;
};

export const getUserEffectivePermissionsService = async (userId) => {
  const user = await loadAccessUser(userId);
  const access = await getEffectivePermissions({
    id: user.id,
    role: user.role,
    appRoleId: user.appRoleId,
    employeeId: user.employee?.id ?? null,
    departmentId: user.employee?.departmentId ?? null,
  });

  const disabledModules = user.employee
    ? (
        await prisma.departmentModule.findMany({
          where: { departmentId: user.employee.departmentId, enabled: false },
          select: { module: true },
        })
      ).map((m) => m.module)
    : [];

  return {
    user: { id: user.id, name: user.name, email: user.email, accountType: user.role },
    assignedRole: user.appRole,
    effectiveRole: access.role,
    department: user.employee?.department ?? null,
    disabledModules,
    permissions: toPermissionList(access.permissions),
    modules: toModuleList(access.permissions),
  };
};

const findDepartmentOr404 = async (id) => {
  const department = await prisma.department.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!department) throw new ApiError(404, 'Department not found');
  return department;
};

export const getDepartmentModulesService = async (departmentId) => {
  const department = await findDepartmentOr404(departmentId);
  const [modules, rows] = await Promise.all([
    listModulesService(),
    prisma.departmentModule.findMany({ where: { departmentId }, select: { module: true, enabled: true } }),
  ]);
  const enabledByModule = new Map(rows.map((r) => [r.module, r.enabled]));

  return {
    department,
    modules: modules.map((module) => ({ module, enabled: enabledByModule.get(module) ?? true })),
  };
};

export const setDepartmentModulesService = async (departmentId, modules, actorId) => {
  await findDepartmentOr404(departmentId);

  const known = new Set(await listModulesService());
  const unknown = modules.map((m) => m.module).filter((m) => !known.has(m));
  if (unknown.length) {
    throw new ApiError(400, `Unknown module(s): ${unknown.join(', ')}`, { unknown });
  }

  await prisma.$transaction(async (tx) => {
    for (const { module, enabled } of modules) {
      await tx.departmentModule.upsert({
        where: { departmentId_module: { departmentId, module } },
        update: { enabled },
        create: { departmentId, module, enabled },
      });
    }
    await writeAudit(tx, {
      actorId,
      action: 'DEPARTMENT_MODULES_UPDATED',
      entity: 'Department',
      entityId: departmentId,
      after: modules,
    });
  });

  invalidateAccessCache();
  return getDepartmentModulesService(departmentId);
};
