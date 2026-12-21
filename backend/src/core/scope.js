/**
 * Builds the Prisma `where` that limits a query to the rows the user may see.
 *   OWN        → rows where ownerField = the user's employee id (or user id when ownerIsUser)
 *   DEPARTMENT → rows where departmentField = the user's department
 *   ALL        → no limit
 * Spread it into the query's where so filtering happens in the database.
 * A user with no employee or department record gets a condition that matches nothing.
 */
const NOTHING = { id: { in: [] } };

export const scopeFor = (
  user,
  scope,
  { ownerField, departmentField, ownerIsUser = false } = {},
) => {
  if (user.role === 'ADMIN' || scope === 'ALL') return {};

  if (scope === 'DEPARTMENT') {
    if (!departmentField || !user.departmentId) return NOTHING;
    return { [departmentField]: user.departmentId };
  }

  if (scope === 'OWN') {
    const ownerId = ownerIsUser ? user.id : user.employeeId;
    if (!ownerField || !ownerId) return NOTHING;
    return { [ownerField]: ownerId };
  }

  return NOTHING;
};
