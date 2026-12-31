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
- `ownerField` and `departmentField` may be dotted paths through relations, e.g. `'assignedTo.departmentId'`.
- Put the scope **after** `id` in a `where` (or use `AND: [...]`): when nothing may match it is `{ id: { in: [] } }`, and a later `id` would overwrite it.

## Which routes check which permission

| Routes | Permission | Scope (`OWN` / `DEPARTMENT`) |
|---|---|---|
| `/leads` GET, POST, PATCH, DELETE, `/leads/bulk` POST | `leads.view` / `create` / `edit` / `delete` (bulk = `create`) | A lead has no department of its own; it belongs to whoever it is assigned to. OWN = assigned to the user (`assignedToId`); DEPARTMENT = assigned to anyone in their department (`assignedTo.departmentId`). Unassigned leads (e.g. fresh imports) are visible only with ALL. A lead a non-admin adds or imports is assigned to them. |
| `/leads/summary` GET (dashboard) | `leads.view` | Counts and lists cover only the leads in the user's scope. |
| `/leads/assignees` GET, `/leads/assign` POST | `leads.assign` | Leads: same scope as above. Assignee: active employees of the Sales department only, whatever the scope; DEPARTMENT also limits it to the user's own department. All or nothing: one lead out of scope fails the whole request. Leads already converted to a seller can't be reassigned. Every change is audit-logged (`LEAD_ASSIGNED`). |
| `/leads` POST, `/leads/:id` PATCH with `assignedToId` | also `leads.assign` | Same assignee rules as `/leads/assign`. Without the permission the request fails with 403. |
| `/leads/:id/follow-ups` GET, POST | `leads.view` / `leads.edit` | Same scope as the lead. Rows are only added, never edited. Won leads accept no more. |
| `/sellers` GET, POST, PATCH (incl. `/:id/status`), DELETE | `sellers.view` / `create` / `edit` / `delete` | OWN = sellers they manage (`sellerProfile.managerId`); DEPARTMENT = sellers converted from a lead assigned within their department (`sellerProfile.lead.assignedTo.departmentId`). Without ALL a new seller must come from such a lead. POST is for Admin and managers only, whatever the role grants. |
| `/teams/employees` GET, POST, PATCH; `PATCH /:id/status` | `teams.view` / `create` / `edit`; status = `teams.delete` | OWN = their own record; DEPARTMENT = their department. ID proofs are never returned to non-admins. Only Admin can set designation (Manager) or ID proofs. |
| `/teams/departments` GET, POST, PATCH, DELETE | `teams.view` / `create` / `edit` / `delete` | OWN and DEPARTMENT both = their own department. Create and delete need ALL. Only Admin can change the manager. |
| `/teams/department-options` | any staff account | id + name only, for dropdowns |
| `/master-data/*` | GET = `master-data.view` (`/states` also with `sellers.view`, for the seller form), POST = `create`, PATCH and PUT = `edit`, DELETE = `delete` | none (global data) |
| `/master-data/task-templates` GET; POST, PATCH; DELETE | `task-templates.view`; `task-templates.edit`; `master-data.delete` | OWN = nothing; DEPARTMENT = services delivered by their department (`service.departmentId`). Not covered by `master-data.*`, except deleting, which only Admin can do by default. |
| `/purchased-services` GET, `/:id/preview` GET, `/:id/generate` POST, `/:id/tasks` POST | `tasks.create` | OWN = nothing; DEPARTMENT = services delivered by their department (`delivery.departmentId` once tasks are generated, `service.departmentId` before). Prices are never returned. |
| `/purchased-services/:id/schedules/:scheduleId` PATCH | `tasks.create` and `tasks.assign` | Same as above. Sets the regular employee, who must be active and in the service's department. |
| `/tasks` GET, `/:id` GET, `/:id/comments` POST | `tasks.view` | OWN = tasks assigned to them (`assigneeId`); DEPARTMENT = their department's tasks (`departmentId`). Assignment history is not returned for OWN. |
| `/tasks/:id/accept`, `reject`, `start`, `progress`, `complete` POST | `tasks.edit` | Always only the current assignee, whatever the scope |
| `/tasks/:id/documents/:type/link` GET, `/tasks/:id/bank-account` GET | `tasks.edit` | Always only the current assignee, even for Admin (404 for others), on tasks of a service that needs documents, while the task is Accepted or In progress (409 otherwise). Every call is audit-logged. |
| `/seller-portal/products` GET, `/:id/link` GET; `/file` POST, `/link` POST, `/:id` DELETE | `catalog.view`; `catalog.create`, sellers only | Always their own submissions, whatever the scope. Sending needs a purchased service that includes listing (409 otherwise). DELETE only hides the record. |
| `/tasks/:id/products/:submissionId/link` GET | `tasks.edit` | Same rule as the task's documents, on listing tasks: only the current assignee, while the task is Accepted or In progress. Audit-logged. |
| `/seller-portal/tasks` GET, `/:serviceId` GET | `tasks.view`, sellers only | Always their own purchased services, whatever the scope. Read-only. Employee names, rejections, comments, instructions and cancelled tasks are never returned. |
| `/tasks/assignees` GET, `/tasks/assign` POST, `/tasks/:id/cancel` POST | `tasks.assign` | OWN = nothing; DEPARTMENT = their department's tasks. The employee must be active and in the task's department. |
| `POST /uploads/:type` | set per type in `uploads.config.js` (`permissions` / `adminOnly`) | n/a |
| `/roles`, `/permissions`, `/access`, `/admin/*` | Admin only | n/a |

A record outside the user's scope returns **404**, not 403, so its existence doesn't leak.
`backend/src/core/permission-matrix.test.js` checks every row above for every role. Add a row when you add an endpoint.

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

- The sidebar is one staff menu (`config/navigation.js`) filtered by permission; never add per-role menus.
  `adminOnly: true` marks Admin-only items.
- Staff pages are registered for every staff role (`/manager/leads`, `/employee/leads`…). `PermissionGate`
  blocks a page the user can't open; "add" pages need the create permission (`permissionForPath`).
- Build links with `useBasePath()` (`${base}/leads`), not `/admin/...`.
- Tables show Edit / Delete only when the page passes `onEdit` / `onDelete`; pass them only when `can(...)` allows.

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