/**
 * Builds the Prisma `where` that limits a query to the rows the user may see.
 *   OWN        → rows where ownerField = the user's employee id (or user id when ownerIsUser)
 *   DEPARTMENT → rows where departmentField = the user's department
 *   ALL        → no limit
 * Spread it into the query's where so filtering happens in the database.
 * A user with no employee or department record gets a condition that matches nothing.
 *
 * A field may be a dotted path through relations, e.g. 'sellerProfile.lead.departmentId'
 * becomes { sellerProfile: { lead: { departmentId: value } } }.
 */
const NOTHING = { id: { in: [] } };

const nest = (path, value) =>
  path
    .split('.')
    .reverse()
    .reduce((inner, key) => ({ [key]: inner }), value);

export const scopeFor = (
  user,
  scope,
  { ownerField, departmentField, ownerIsUser = false } = {},
) => {
  if (user.role === 'ADMIN' || scope === 'ALL') return {};

  if (scope === 'DEPARTMENT') {
    if (!departmentField || !user.departmentId) return NOTHING;
    return nest(departmentField, user.departmentId);
  }

  if (scope === 'OWN') {
    const ownerId = ownerIsUser ? user.id : user.employeeId;
    if (!ownerField || !ownerId) return NOTHING;
    return nest(ownerField, ownerId);
  }

  return NOTHING;
};
