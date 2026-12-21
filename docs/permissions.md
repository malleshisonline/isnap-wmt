# Roles and permissions

Admin manages access under **Access Control** in the admin sidebar.

## How access is decided

A staff user can do something only when all three layers allow it. Admin skips all three.

1. **Role.** Every user has one role. `User.appRoleId` holds a custom role. If it is empty, or the
   role is inactive, the user gets the system role for their account type (`User.role`: Manager,
   Employee or Seller). A role is a list of permissions, each with a scope.
2. **Department modules.** A module switched off for a department removes its permissions from everyone
   in that department. A module that has never been configured is on.
3. **Scope.** This decides which rows the user sees:
   - `OWN`: their own records
   - `DEPARTMENT`: their department's records
   - `ALL`: everything

`User.role` is still the **account type**. It decides the login flow and app section, and the existing
`requireRole(...)` checks keep using it.

## Protecting a route

```js
import requireAuth from '../../middlewares/requireAuth.js';
import { requirePermission } from '../../core/permissions.js';

router.get('/', requireAuth, requirePermission('leads.view'), listLeads);
```

`requirePermission` returns 403 when the key is missing. Otherwise it sets `req.scope`.

## Limiting rows to the user's scope

```js
import { scopeFor } from '../../core/scope.js';

const where = {
  ...scopeFor(req.user, req.scope, { ownerField: 'assigneeId', departmentField: 'departmentId' }),
  ...filters,
};
const leads = await prisma.lead.findMany({ where });
```

- `ownerField` is matched against the user's **employee id**. Pass `ownerIsUser: true` to match the user id instead.
- Filter inside the query, never after fetching.
- Return 404 for a single record that is out of scope.

## Adding a permission

- **Used by code:** add it to `backend/src/core/permissions.catalog.js`, then run `npm run db:seed:access`
  in `backend`. System permissions can't be deleted, and their key never changes.
- **Created by Admin in the UI:** it can be given to roles straight away. It only affects
  something once a developer checks the key in code (`requirePermission` or `can()` in the UI).

## In the frontend

```js
import { usePermissions } from "../features/auth/hooks/usePermissions";

const { can, scopeOf } = usePermissions();
{can("leads.assign") && <AssignButton />}
```

This only shows or hides UI. The API checks permissions again on every request.

## Admin API (Admin only, every change is audit-logged)

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/roles` | List / create roles |
| GET/PATCH/DELETE | `/roles/:id` | Read / rename, describe, (de)activate / delete (only when unused) |
| PUT | `/roles/:id/permissions` | Replace the role's permissions `[{ key, scope }]` |
| GET/POST | `/permissions` | List grouped by module / create |
| GET | `/permissions/modules` | Module names |
| PATCH/DELETE | `/permissions/:id` | Edit label and description / delete (custom and unused only) |
| GET | `/access/users` | Users with their role (`search`, `accountType`, `page`, `limit`) |
| PUT | `/access/users/:id/role` | Assign `{ appRoleId }` (`null` = default role) |
| GET | `/access/users/:id/effective-permissions` | What a user can do, and why |
| GET/PUT | `/access/departments/:id/modules` | Switch modules on or off for a department |

`GET /auth/me` now also returns
`access: { role, isAdmin, permissions: [{ key, scope }], modules }`.
