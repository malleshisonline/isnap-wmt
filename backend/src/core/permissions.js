import { prisma } from '../config/db.js';

const SCOPE_RANK = { OWN: 1, DEPARTMENT: 2, ALL: 3 };

let rolesCache = null;
const deptCache = new Map();

// Call after any change to roles, permissions, grants or department modules.
export const invalidateAccessCache = () => {
  rolesCache = null;
  deptCache.clear();
};

const loadRoles = async () => {
  if (rolesCache) return rolesCache;
  const roles = await prisma.appRole.findMany({
    include: { permissions: { include: { permission: { select: { key: true, module: true } } } } },
  });
  rolesCache = new Map(
    roles.map((r) => [
      r.id,
      {
        id: r.id,
        name: r.name,
        accountType: r.accountType,
        isSystem: r.isSystem,
        status: r.status,
        grants: r.permissions.map((rp) => ({
          key: rp.permission.key,
          module: rp.permission.module,
          scope: rp.scope,
        })),
      },
    ]),
  );
  return rolesCache;
};

const loadDisabledModules = async (departmentId) => {
  if (!departmentId) return new Set();
  if (deptCache.has(departmentId)) return deptCache.get(departmentId);
  const rows = await prisma.departmentModule.findMany({
    where: { departmentId, enabled: false },
    select: { module: true },
  });
  const disabled = new Set(rows.map((r) => r.module));
  deptCache.set(departmentId, disabled);
  return disabled;
};

// An assigned role only counts while it is active and matches the account type;
// otherwise the user falls back to the system role of their account type.
export const pickRole = (roles, user) => {
  const assigned = user.appRoleId ? roles.get(user.appRoleId) : null;
  if (assigned && assigned.status === 'ACTIVE' && assigned.accountType === user.role) {
    return assigned;
  }
  for (const r of roles.values()) {
    if (r.isSystem && r.accountType === user.role) return r;
  }
  return null;
};

export const computePermissions = (grants, disabledModules) => {
  const result = new Map();
  for (const g of grants) {
    if (disabledModules.has(g.module)) continue;
    const current = result.get(g.key);
    if (!current || SCOPE_RANK[g.scope] > SCOPE_RANK[current]) result.set(g.key, g.scope);
  }
  return result;
};

/**
 * Returns { isAdmin, role, permissions: Map<key, scope> } for a user loaded by requireAuth.
 * Admin always gets every permission with scope ALL.
 */
export const getEffectivePermissions = async (user) => {
  if (user.role === 'ADMIN') {
    const all = await prisma.permission.findMany({ select: { key: true } });
    return {
      isAdmin: true,
      role: { id: null, name: 'Admin' },
      permissions: new Map(all.map((p) => [p.key, 'ALL'])),
    };
  }

  const roles = await loadRoles();
  const role = pickRole(roles, user);
  if (!role) return { isAdmin: false, role: null, permissions: new Map() };

  const disabled = await loadDisabledModules(user.departmentId);
  return {
    isAdmin: false,
    role: { id: role.id, name: role.name },
    permissions: computePermissions(role.grants, disabled),
  };
};

export const toPermissionList = (permissions) =>
  [...permissions.entries()].map(([key, scope]) => ({ key, scope }));

export const toModuleList = (permissions) => [
  ...new Set([...permissions.keys()].map((key) => key.split('.')[0])),
];

/**
 * Route guard: 403 unless the user has the permission. Puts the scope on req.scope
 * so the service can pass it to scopeFor(). Use after requireAuth.
 */
export const requirePermission = (key) => async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required.' });

    const { permissions } = await getEffectivePermissions(req.user);
    const scope = permissions.get(key);
    if (!scope) {
      return res
        .status(403)
        .json({ message: 'You do not have permission to access this resource.' });
    }

    req.scope = scope;
    next();
  } catch (error) {
    next(error);
  }
};
