import { prisma } from '../../../config/db.js';
import { ApiError } from '../../../utils/ApiError.js';
import { writeAudit } from '../../../core/audit.js';
import { invalidateAccessCache } from '../../../core/permissions.js';

const toPermissionDto = (p) => ({
  id: p.id,
  key: p.key,
  module: p.module,
  action: p.action,
  label: p.label,
  description: p.description,
  isSystem: p.isSystem,
  roleCount: p._count?.roles ?? 0,
});

const findPermissionOr404 = async (id) => {
  const permission = await prisma.permission.findUnique({
    where: { id },
    include: { _count: { select: { roles: true } } },
  });
  if (!permission) throw new ApiError(404, 'Permission not found');
  return permission;
};

export const listPermissionsService = async () => {
  const permissions = await prisma.permission.findMany({
    include: { _count: { select: { roles: true } } },
    orderBy: [{ module: 'asc' }, { action: 'asc' }],
  });

  const groups = new Map();
  for (const p of permissions) {
    if (!groups.has(p.module)) groups.set(p.module, []);
    groups.get(p.module).push(toPermissionDto(p));
  }
  return [...groups.entries()].map(([module, items]) => ({ module, permissions: items }));
};

export const listModulesService = async () => {
  const rows = await prisma.permission.findMany({
    distinct: ['module'],
    select: { module: true },
    orderBy: { module: 'asc' },
  });
  return rows.map((r) => r.module);
};

export const createPermissionService = async ({ module, action, label, description }, actorId) => {
  const key = `${module}.${action}`;
  const duplicate = await prisma.permission.findUnique({ where: { key }, select: { id: true } });
  if (duplicate) throw new ApiError(409, `Permission "${key}" already exists`);

  const permission = await prisma.$transaction(async (tx) => {
    const created = await tx.permission.create({
      data: { key, module, action, label, description: description ?? null, createdById: actorId },
      include: { _count: { select: { roles: true } } },
    });
    await writeAudit(tx, {
      actorId,
      action: 'PERMISSION_CREATED',
      entity: 'Permission',
      entityId: created.id,
      after: { key, label, description: created.description },
    });
    return created;
  });

  invalidateAccessCache();
  return toPermissionDto(permission);
};

// The key is never changed: code and role grants refer to it.
export const updatePermissionService = async (id, { label, description }, actorId) => {
  const existing = await findPermissionOr404(id);

  const permission = await prisma.$transaction(async (tx) => {
    const updated = await tx.permission.update({
      where: { id },
      data: {
        ...(label !== undefined && { label }),
        ...(description !== undefined && { description }),
      },
      include: { _count: { select: { roles: true } } },
    });
    await writeAudit(tx, {
      actorId,
      action: 'PERMISSION_UPDATED',
      entity: 'Permission',
      entityId: id,
      before: { label: existing.label, description: existing.description },
      after: { label: updated.label, description: updated.description },
    });
    return updated;
  });

  return toPermissionDto(permission);
};

export const deletePermissionService = async (id, actorId) => {
  const existing = await findPermissionOr404(id);

  if (existing.isSystem) {
    throw new ApiError(400, 'System permissions are used by the code and cannot be deleted', {
      code: 'SYSTEM_PERMISSION',
    });
  }
  if (existing._count.roles > 0) {
    throw new ApiError(
      409,
      `This permission is given to ${existing._count.roles} role(s). Remove it from those roles first.`,
      { code: 'PERMISSION_IN_USE', roleCount: existing._count.roles },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.permission.delete({ where: { id } });
    await writeAudit(tx, {
      actorId,
      action: 'PERMISSION_DELETED',
      entity: 'Permission',
      entityId: id,
      before: { key: existing.key, label: existing.label },
    });
  });

  invalidateAccessCache();
  return { id, key: existing.key };
};
