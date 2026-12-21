import {
  DEFAULT_GRANTS,
  SYSTEM_PERMISSIONS,
  SYSTEM_ROLES,
} from '../src/core/permissions.catalog.js';

// Safe to run many times: grants are only set when a system role is first created,
// so later edits made by Admin are kept.
export async function seedAccessControl(prisma) {
  for (const p of SYSTEM_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { label: p.label, isSystem: true },
      create: { ...p, isSystem: true },
    });
  }

  const permissions = await prisma.permission.findMany({ select: { id: true, key: true } });
  const idByKey = new Map(permissions.map((p) => [p.key, p.id]));

  for (const role of SYSTEM_ROLES) {
    const existing = await prisma.appRole.findFirst({
      where: { accountType: role.accountType, isSystem: true },
      select: { id: true },
    });
    if (existing) continue;

    const grants = Object.entries(DEFAULT_GRANTS[role.accountType] ?? {}).map(([key, scope]) => ({
      permissionId: idByKey.get(key),
      scope,
    }));

    await prisma.appRole.create({
      data: { ...role, isSystem: true, permissions: { create: grants } },
    });
  }

  return { permissions: SYSTEM_PERMISSIONS.length, roles: SYSTEM_ROLES.length };
}
