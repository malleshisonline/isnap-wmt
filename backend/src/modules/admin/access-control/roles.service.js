import { prisma } from '../../../config/db.js';
import { ApiError } from '../../../utils/ApiError.js';
import { writeAudit } from '../../../core/audit.js';
import { invalidateAccessCache } from '../../../core/permissions.js';

const roleDetailInclude = {
  permissions: {
    include: {
      permission: { select: { id: true, key: true, module: true, action: true, label: true } },
    },
    orderBy: { permission: { key: 'asc' } },
  },
  _count: { select: { users: true } },
};

const toRoleDto = (role) => ({
  id: role.id,
  name: role.name,
  description: role.description,
  accountType: role.accountType,
  isSystem: role.isSystem,
  status: role.status,
  userCount: role._count?.users ?? 0,
  ...(role.permissions && {
    permissions: role.permissions.map((rp) => ({ ...rp.permission, scope: rp.scope })),
  }),
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
});

const findRoleOr404 = async (client, id) => {
  const role = await client.appRole.findUnique({ where: { id }, include: roleDetailInclude });
  if (!role) throw new ApiError(404, 'Role not found');
  return role;
};

// The Admin role always has full access, so it can never be edited or deleted.
const assertEditable = (role) => {
  if (role.accountType === 'ADMIN') {
    throw new ApiError(400, 'The Admin role has full access and cannot be changed', {
      code: 'ADMIN_ROLE_LOCKED',
    });
  }
};

const assertUniqueName = async (name, exceptId) => {
  const duplicate = await prisma.appRole.findFirst({
    where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });
  if (duplicate) throw new ApiError(409, 'A role with this name already exists');
};

const resolveGrants = async (client, grants) => {
  if (!grants.length) return [];
  const keys = grants.map((g) => g.key);
  const found = await client.permission.findMany({
    where: { key: { in: keys } },
    select: { id: true, key: true },
  });
  const idByKey = new Map(found.map((p) => [p.key, p.id]));
  const unknown = keys.filter((k) => !idByKey.has(k));
  if (unknown.length) {
    throw new ApiError(400, `Unknown permission(s): ${unknown.join(', ')}`, { unknown });
  }
  return grants.map((g) => ({ permissionId: idByKey.get(g.key), scope: g.scope }));
};

const grantSnapshot = (role) =>
  role.permissions.map((rp) => ({ key: rp.permission.key, scope: rp.scope }));

export const listRolesService = async ({ accountType, status } = {}) => {
  const roles = await prisma.appRole.findMany({
    where: { ...(accountType && { accountType }), ...(status && { status }) },
    include: { _count: { select: { users: true, permissions: true } } },
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
  });
  return roles.map((r) => ({ ...toRoleDto(r), permissionCount: r._count.permissions }));
};

export const getRoleService = async (id) => toRoleDto(await findRoleOr404(prisma, id));

export const createRoleService = async ({ name, description, accountType, permissions }, actorId) => {
  await assertUniqueName(name);

  const role = await prisma.$transaction(async (tx) => {
    const grants = await resolveGrants(tx, permissions);
    const created = await tx.appRole.create({
      data: {
        name,
        description: description ?? null,
        accountType,
        createdById: actorId,
        permissions: { create: grants },
      },
      include: roleDetailInclude,
    });
    await writeAudit(tx, {
      actorId,
      action: 'ROLE_CREATED',
      entity: 'AppRole',
      entityId: created.id,
      after: { name, accountType, permissions },
    });
    return created;
  });

  invalidateAccessCache();
  return toRoleDto(role);
};

export const updateRoleService = async (id, data, actorId) => {
  const existing = await findRoleOr404(prisma, id);
  assertEditable(existing);

  // System roles are the fallback for users without a custom role, so they must stay active.
  if (existing.isSystem && data.status === 'INACTIVE') {
    throw new ApiError(400, 'System roles cannot be deactivated');
  }
  if (data.name) await assertUniqueName(data.name, id);

  const role = await prisma.$transaction(async (tx) => {
    const updated = await tx.appRole.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.status !== undefined && { status: data.status }),
      },
      include: roleDetailInclude,
    });
    await writeAudit(tx, {
      actorId,
      action: 'ROLE_UPDATED',
      entity: 'AppRole',
      entityId: id,
      before: { name: existing.name, description: existing.description, status: existing.status },
      after: { name: updated.name, description: updated.description, status: updated.status },
    });
    return updated;
  });

  invalidateAccessCache();
  return toRoleDto(role);
};

export const replaceRolePermissionsService = async (id, permissions, actorId) => {
  const existing = await findRoleOr404(prisma, id);
  assertEditable(existing);

  const role = await prisma.$transaction(async (tx) => {
    const grants = await resolveGrants(tx, permissions);
    await tx.rolePermission.deleteMany({ where: { roleId: id } });
    if (grants.length) {
      await tx.rolePermission.createMany({
        data: grants.map((g) => ({ ...g, roleId: id })),
      });
    }
    await writeAudit(tx, {
      actorId,
      action: 'ROLE_PERMISSIONS_REPLACED',
      entity: 'AppRole',
      entityId: id,
      before: grantSnapshot(existing),
      after: permissions,
    });
    return findRoleOr404(tx, id);
  });

  invalidateAccessCache();
  return toRoleDto(role);
};

export const deleteRoleService = async (id, actorId) => {
  const existing = await findRoleOr404(prisma, id);
  assertEditable(existing);

  if (existing.isSystem) {
    throw new ApiError(400, 'System roles cannot be deleted', { code: 'SYSTEM_ROLE' });
  }
  if (existing._count.users > 0) {
    throw new ApiError(
      409,
      `This role is assigned to ${existing._count.users} user(s). Reassign them or deactivate the role instead.`,
      { code: 'ROLE_IN_USE', userCount: existing._count.users },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.appRole.delete({ where: { id } });
    await writeAudit(tx, {
      actorId,
      action: 'ROLE_DELETED',
      entity: 'AppRole',
      entityId: id,
      before: { name: existing.name, accountType: existing.accountType, permissions: grantSnapshot(existing) },
    });
  });

  invalidateAccessCache();
  return { id, name: existing.name };
};
