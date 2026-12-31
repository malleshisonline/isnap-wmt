# CLAUDE.md — iSnap Work Management Tool (WMT)

This file gives Claude Code the context and rules for building the iSnap Work Management Tool.
Read it before every task. If a request conflicts with a rule here, stop and ask; don't guess.

Source of truth: *iSnap WMT – Architecture Blueprint v1.0* (2 Dec 2026). The blueprint wins over this
file when they disagree, and decisions the team made later win over both (see "Decisions log").

---

## 1. What we are building

One web platform that takes an iSnap client from **first lead to paid invoice**:
leads, sellers, agreements, service tasks, alerts, products and billing. Each person sees only what
they need.

**Company:** ISNAP ONLINE PVT LTD, Hyderabad. iSnap is an end-to-end eCommerce growth partner: marketplace
onboarding and management, D2C brand stores, logistics, photography and content, digital marketing and technology.

**Core flow (a service chosen once drives everything else, so nothing is typed twice):**

```
Lead → Seller → Agreement → Tasks → Delivery → Alerts → Invoice → Upsell
```

**Three loops:**
- **Rejection loop:** a team member may reject a task only while it is `TODO`. The service manager approves (with a new assignee) or denies. If there's no decision in 24 h, Admin is alerted.
- **Rework loop:** a seller may request changes within **7 days** after a task is `DONE`. The task re-opens with the **same owner** and keeps its history.
- **Growth loop:** inactive marketplace registrations become `UpsellOpportunity` records for the key account manager (KAM).

**Not in v1.0. Don't build these unless asked:** WMS, WhatsApp/SMS, marketplace APIs,
iBOSS integration, Admin 2FA, attendance/KPIs, support tickets/QC. Keep the code open for them
(adapters, events) but write no feature code for them.

> iBOSS is iSnap's own internal automation tool for seller onboarding and workflow. It isn't the public "iboss" security product.

---

## 2. Users and roles

One React app with two sections: a **Staff** section (Admin, Manager and Team views) and a **Seller** section.

| Access role | Can see | Main jobs |
|---|---|---|
| `ADMIN` | Everything, plus the audit log | Leads, sellers, services, billing, master data, team, escalations |
| `SERVICE_MANAGER` | **Own service line only** | Gets the service's tasks, assigns them, decides rejections within 24 h |
| `TEAM_MEMBER` | **Assigned leads and tasks only** | Follows up leads, accepts/works/completes tasks, comments |
| `SELLER` | **Own business only** | Activates account, accepts agreement, uploads products, tracks tasks, sees platforms and invoices |

**Job role ≠ access role.** Every staff user has one of each.
- **Job role** (UI/UX Designer, Catalog Executive, Digital Marketing, KAM…) decides *what work* they can be assigned. Admin manages it in Master data → Job roles.
- **Access role** (Admin / Service Manager / Team Member / Seller) decides *what they can see and do*: menus, buttons and query scope.
- Never mix the two in code, schema or UI labels.

Permissions are granular (`view / edit / delete / export` per module). Sensitive actions (invoice send, payment record,
reassignment, deactivation) need a **specific permission** and are always audit-logged.

---

## 3. Tech stack (fixed unless the team decides otherwise)

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, React Router, TanStack Query, React Hook Form + Zod |
| Backend | Node.js + Express, REST under `/api/v1`, OpenAPI docs |
| Jobs | `node-cron` running inside the API process |
| Database | **PostgreSQL** with **Prisma ORM** |
| Auth | Express sessions with 30 min inactive logout, email OTP |
| Validation | Zod schemas, shared between web and api |
| Files | Private storage behind an adapter (Cloudinary or S3, **to be confirmed**) |
| Email | Behind an adapter (Google SMTP / Resend / SES, **to be confirmed**) |
| Errors | Sentry |
| Testing | Vitest (or Jest), Supertest, React Testing Library, Cypress for key journeys |
| Hosting | Hostinger VPS + Nginx + PM2, HTTPS; GitHub Actions CI/CD |

**Environment rules:**
- **No Docker.** Don't add Dockerfiles, docker-compose or container-only instructions.
- **Development DB:** PostgreSQL installed locally.
- **Production DB:** self-hosted PostgreSQL on the Hostinger VPS. **Don't use Neon** or any other cloud-hosted DB.
- The app is web-only. There is no mobile app, but seller screens must be mobile-friendly.
- Ask before adding any new dependency. Prefer what is already in the stack.

---

## 4. Repository layout

Monorepo with npm workspaces:

```
/apps
  /web                 React + Vite
    /src
      /app             router, providers, layout shells (StaffLayout, SellerLayout)
      /features/<module>   pages, components, hooks, api calls per module
      /components/ui   shared UI library (Nikhil owns): inputs, tables, modals, StatusBadge, Kanban
      /lib             api client, auth/idle timer, formatters (money, dates)
  /api                 Node + Express
    /src
      /modules/<module>    routes.ts, controller.ts, service.ts, repo.ts, schemas.ts, *.test.ts
      /core            auth, rbac, scope, errors, audit, idempotency, transitions, logger
      /jobs            cron jobs (one file per job)
      /adapters        email/, storage/, pincode/ (interfaces + implementations)
      /events          internal domain events (task.completed, …)
    /prisma            schema.prisma, migrations/, seed.ts
/packages
  /shared              Zod schemas, enums, status transition tables, shared types
/docs                  runbook, API notes, decisions
```

**Module list** (one folder each, in both api and web):
`identity`, `master-data`, `leads`, `sellers`, `agreements`, `tasks`, `alerts`, `comments`, `catalog`, `billing`, `dashboards`, `audit`.

**Module boundaries:** a module never queries another module's tables directly. Call that module's
service, or emit an event. This keeps the modular monolith ready to split later.

---

## 5. Commands

> Update this section once the scripts exist. Run these from the repo root.

```bash
npm install                      # install all workspaces
npm run dev                      # web + api together
npm run dev -w apps/api          # api only
npm run dev -w apps/web          # web only
npm run lint && npm run typecheck
npm test                         # all unit + integration tests
npm run test:e2e                 # Cypress key journeys
npx prisma migrate dev -w apps/api --name <change>   # new migration (dev only)
npx prisma db seed -w apps/api   # seed master data + demo users
```

Current scripts (run inside `backend/`): `npm test` (Vitest + Supertest against the local DB),
`npm run db:seed:access` (system permissions and roles; safe to re-run).

Before you say a task is done: **lint, typecheck and tests must pass.**

---

## 6. Non-negotiable business rules

These are the rules most likely to be broken. Follow them exactly.

### Money and GST
- Store money as **integer paise** (`Int` / `BigInt`). Never use float or decimal rupees in code or the DB.
- Format to ₹ only in the UI (`formatINR(paise)`).
- Invoices: types `ADVANCE`, `BALANCE`, `COMPLETION`. GST is calculated on the server only. Invoice numbering is sequential and gap-safe (do it in a transaction).
- Admin reviews an invoice before it is sent. Payments are recorded manually in v1.0.
- Exception (approved Dec 2026): seller onboarding payments use Razorpay and are verified automatically. `Payment.activeKey` prevents duplicates there, so no `Idempotency-Key` is needed.
- Other invoice and payment endpoints require an **`Idempotency-Key`** header. Repeat requests return the first result.

### Never delete
- `Invoice`, `InvoiceLine`, `Payment`, `AuditLog`, `Agreement` versions: **no hard or soft deletes.** Use statuses (`CANCELLED`, `VOID`) instead.
- Other records use deactivation (`status = INACTIVE`) rather than deletion when they are referenced elsewhere.
 
### Role scope inside every query
- Every list or read query gets its scope from the logged-in user **inside the database query** (`where` clause). Never filter after fetching.
  - Manager → `service.managerId = user.id`
  - Team member → `assigneeId = user.id`
  - Seller → `sellerId = user.sellerId`
- Use the shared helper `core/scope.ts` (`scopeFor(user, resource)`). Never hand-write scope conditions in a controller.
- Returning 404 (not 403) for out-of-scope records is preferred, so record existence doesn't leak.
- Every new endpoint gets a row in the **role × endpoint permission test matrix**.

### Status lifecycles (enforced by transition tables in `packages/shared`)
Status changes go only through `transition(entity, from, to, user)`. That function checks the allowed table
and writes `changedAt` and `changedById`. Never set `status` directly.

| Record | Statuses |
|---|---|
| Lead | `NEW → CONTACTED → WON` (convert to seller) or `LOST` (reason required). A contacted lead has an outcome: `INTERESTED`, `NOT_INTERESTED` or `FOLLOW_UP_REQUIRED`. Only `INTERESTED` can become `WON`, and only `NOT_INTERESTED` can become `LOST`. There is **no "Closed" status.** |
| Seller | `DRAFT → INVITED` (72 h link) `→ AGREEMENT_PENDING → ACTIVE ⇄ ON_HOLD → INACTIVE` |
| SellerPlatform | `NOT_REGISTERED → REGISTRATION_IN_PROGRESS → ACTIVE → INACTIVE → REACTIVATED` |
| Task | `NEW → TODO` (assigned) `→ IN_PROGRESS → DONE → CHANGE_REQUESTED` (≤7 days after Done) |

- Task flags (booleans, not statuses): `isDelayed` (set by the hourly job) and `isRejected` (awaiting manager decision).
- Seller-facing task labels: `New`, `In Progress`, `Completed`, `Delayed`. Map these in one place only.
- Seller **state** = Indian state (location master). Seller **status** = lifecycle. Keep both fields; never confuse them.

### Tasks and timelines
- Tasks are **auto-generated** from the `TaskTemplate` of each purchased `SellerService`.
- `startDate` is set when the manager assigns, or when the agreement is accepted for auto-assigned work.
- `dueDate = startDate + template SLA days`. A manager may shorten it, but never beyond the agreed service duration.
- `priority`: `HIGH / MEDIUM / LOW`. Show it on every card and use it for sorting.
- Rejection is allowed **only while `TODO`** and needs a reason from the `RejectionReason` master (`Other` requires text).

### Leads
- Required fields: name, mobile, business type, lead source, assigned to, next follow-up date, details.
- Run a duplicate check on mobile and email (warn, and show the existing lead).
- Each follow-up is a **new `LeadFollowUp` row** (date, mode, outcome, next date). Never overwrite. The contact outcome and next date change only by logging a follow-up, and `WON` needs at least one. Calls, messages and emails are logged, not sent from WMT. Show the follow-up count and the owner-written lead summary at the top.
- Managers assign leads to team members (`leads.assign`). Team members follow up and mark the lead `WON` or `LOST`.
- Converting a `WON` lead creates a `Seller` linked to the lead. Only a manager (or Admin) does this.

### Master data
- States/cities, services (manager, team, SLA, price, billing type), task templates, categories, marketplaces
  (type: marketplace / quick commerce / global / D2C), business types, lead sources, job roles, rejection reasons.
- Other screens **always pick from master lists** and never use free text. Only Admin manages master data (managers may edit task templates).

### Agreements
- Generated from the seller's service lines. Shown as a popup summary, then **"I Accept" + email OTP**.
- Store the signed copy and its version. New services are added through an **addendum**, never by editing a signed agreement.

### Catalog
- Product CSV upload by category, with a sample file. Validate every row and give a downloadable error report plus a success count ("254 products uploaded"). On hold until the product columns are agreed; see the decisions log, 31 Dec 2026.

### Files and privacy
- All files are private and served by **short-lived signed URLs**.
- ID proofs (Aadhaar, PAN, passport, DL) are visible to **Admin only**. Don't return them in any other role's response, not even the URL. One exception: seller documents on a Brand Launch task (see the decisions log, 31 Dec 2026).

---

## 7. Alerts, emails and scheduled jobs

**Email is never sent inside the request.** Write an `EmailLog` row with status `PENDING` (outbox pattern).
A worker sends it after the response, and failures are retried every 5 minutes. An email provider outage must
never block or fail a user action. Every email is logged.

| Event | When | In-app | Email | Recipients |
|---|---|---|---|---|
| Task assigned | Instantly | ✓ | ✓ | Employee (seller sees "New") |
| Task due tomorrow | Daily 09:00 IST | **Red alert** | ✓ | Employee + manager |
| Task overdue | Hourly after due | `isDelayed` flag | ✓ | Employee + manager; shown on Admin dashboard |
| Task completed | Instantly | ✓ | ✓ (permanent record) | **Seller + manager + employee** |
| Task rejected | Instantly | ✓ | ✓ | Manager; Admin if undecided after 24 h |
| Seller change request | ≤7 days after Done | ✓ | ✓ | Manager + employee |
| Lead follow-up due | Daily 09:00 IST | ✓ | ✓ | Lead owner; manager if overdue |
| Platform inactive | Daily scan | ✓ | ✓ | KAM + Admin |
| Invoice sent / overdue | On send; daily after due | ✓ | ✓ | Seller; Admin |
| Latest update published | On publish | ✓ | Optional | Selected audience |

**Cron jobs** (`apps/api/src/jobs`, timezone **`Asia/Kolkata`**):
- 09:00 daily: red alert + email for tasks due tomorrow
- Hourly: set `isDelayed` on overdue tasks and notify
- 09:00 daily: lead follow-ups due today
- Hourly: escalate rejections undecided after 24 h
- Daily: scan `SellerPlatform`, and create an `UpsellOpportunity` for each one that is `INACTIVE`
- Daily: invoice reminders and set `OVERDUE`
- Every 5 min: retry failed emails

Job rules: every job must be **idempotent** (safe to run twice, no duplicate alerts or emails), so record what was sent.
Store all timestamps in **UTC** and convert to IST only for scheduling and display.

---

## 8. Security

- **15-minute idle logout.** The frontend idle timer (mouse, keys, scroll, touch) shows a **60-second warning**, then logs out. Server side, the access token lasts 15 min and the refresh token expires after 15 min of idle time, so the user must log in again.
- Passwords are hashed with argon2 (or bcrypt). Lock the account **after 5 failed logins**. Rate-limit login, OTP and upload endpoints.
- Login works by email or mobile. Forgot-password uses email OTP. Invite links are valid for **72 hours**.
- Use HTTPS everywhere. Secrets live only in `.env`, which is **never committed**. Keep `.env.example` up to date.
- Validate every request body, query and param with Zod. Never trust client-sent role, sellerId or prices.
- Audit log covers logins/logouts, agreements, invoices, payments, reassignments and deactivations. Records are append-only.
- Backups: automated Postgres backups with point-in-time recovery. Target RTO 4 h, RPO 15 min. The restore must be tested before go-live.
- Code that touches **login, permissions or billing needs two reviewers.** Flag this in the PR description.

---

## 9. API conventions

- Base path `/api/v1`. Use plural nouns: `/leads`, `/leads/:id/follow-ups`, `/tasks/:id/reject`.
- Actions that change status are explicit endpoints (`POST /tasks/:id/accept`, `/complete`, `/reject`, `/decide`). Don't use a generic PATCH of `status`.
- Error shape: `{ "error": { "code": "TASK_NOT_REJECTABLE", "message": "...", "details": {} } }`, with the correct HTTP status.
- Lists: `?page=&pageSize=&sort=&q=` → `{ data, page, pageSize, total }`.
- Dates are ISO 8601 in UTC. Money is in paise (integer).
- Every route is documented in OpenAPI, with its Zod schema in `packages/shared`.
- Controllers stay thin: validate → call the service → return. Business rules live in the service. DB access lives in the repo.

---

## 10. Data model (Prisma)

Group the models by domain in `schema.prisma`:

- **Identity:** User, AccessRole, Permission, Session, AuditLog
- **Master data:** State, City, Service, TaskTemplate, Category, Marketplace, BusinessType, LeadSource, JobRole, RejectionReason
- **CRM:** Lead, LeadFollowUp, UpsellOpportunity
- **Sellers:** Seller, SellerService, SellerPlatform, Agreement, Document
- **Work:** Task, TaskRejection, Comment, Attachment
- **Communication:** Notification, EmailLog, Announcement
- **Catalog:** ProductUpload, Product
- **Finance:** Invoice, InvoiceLine, Payment

Key relationships:
- Lead 1→n LeadFollowUp. Lead → Seller (on WON)
- Seller 1→n SellerService 1→n Task (from TaskTemplate)
- Seller 1→n SellerPlatform (Marketplace + status)
- Task n→1 assignee (User). Task n→1 Service (whose manager owns it)
- Agreement → Invoice (advance). Done tasks → Invoice (balance)

Schema rules:
- Every table has `id` (cuid/uuid), `createdAt` and `updatedAt`. Mutable business records also get `createdById`.
- Use Prisma enums for statuses and keep them in sync with `packages/shared`.
- Add indexes on foreign keys and on fields used for scope or filters (`assigneeId`, `sellerId`, `serviceId`, `status`, `dueDate`).
- Team member fields: full name, employee ID (`IS001…`), gender, email, mobile, photo, job role, access role, service line, reporting manager, joining date, ID proof type + file.
- **Never edit an applied migration.** Create a new one. Never run `migrate reset` against anything except a local DB.

---

## 11. Frontend conventions

- Menus and buttons are **built from the user's permissions** that the API returns. Never hard-code menus by role name.
- Server state lives in TanStack Query. Don't copy server data into global state.
- Forms use React Hook Form + the shared Zod schema (the same schema the API uses).
- Build every screen from the shared UI library (`components/ui`). Never style one-off copies of tables, modals or badges.
- `StatusBadge` is the single place that maps a status to its label and colour. The red alert style is reserved for due-tomorrow and delayed tasks.
- Seller screens must work at 360 px width.
- Brand: iSnap green as the primary colour, white background and a clean modern look. Footer tagline: "Your Business Growth Partner".

---

## 12. Testing

- Unit tests for every service rule in section 6 (transitions, due-date maths, paise/GST, 7-day window, 24 h escalation).
- Integration tests (Supertest + a local test DB) for every endpoint, including the **role × endpoint permission matrix**: each role must be allowed or denied as expected.
- Job tests: run each job twice and check it produces no duplicates.
- Cypress journey for the full flow, using the example seller **SK Fashions**: lead → follow-ups → won → seller → invite → agreement + OTP → tasks → assign → complete → completion email → invoice → payment.
- Bug fixes start with a failing test.

---

## 13. How Claude should work in this repo

1. **Plan first** for anything touching more than one module, the schema or auth. Write a short plan and wait for approval.
2. Work **one module at a time**, in phase order. Don't build features from a later phase early.
3. Keep PRs small and focused. Branches are `feat/<module>-<short>`, `fix/<module>-<short>` or `chore/...`.
4. Commits follow Conventional Commits: `feat(tasks): add reject endpoint`.
5. After each change, run lint, typecheck and the related tests, and report the results honestly. If something fails or is skipped, say so.
6. **Ask, don't guess** about open decisions (section 15), unclear business rules, new dependencies, or anything that deletes data.
7. Never commit secrets, `.env`, real seller data or ID proofs. Use seed or demo data only.
8. Update this file and `/docs` when a rule or decision changes.
9. Write simple, readable code. The team includes freshers, so add short comments to explain *why* (not *what*) in tricky business logic.

---

## 14. Phases and current focus

Build starts **Mon 7 Dec 2026**. 18 weeks, including a 2-week buffer.

| Phase | Weeks | Scope | Milestone |
|---|---|---|---|
| 1 · Foundation | W1–W5 | Repo, CI/CD, staging; login, 4 roles, permissions, idle logout, lockout; all master data; team members and latest updates; leads + follow-ups + convert; sellers, services, platforms, invite, agreement + OTP | **Demo 1 – Fri 8 Jan 2027** |
| 2a · Tasks & alerts | W6–W9 | Task generation, manager queue, accept/reject/decide, 24 h escalation, timelines, Delayed flag, completion email, red alerts, comments, @mentions, bell, seller task view, team dashboard | **Pilot go-live – Fri 12 Feb 2027 (W10)** |
| 2b · Platforms, catalog, billing | W11–W13 | Platform panel + upsell, CSV upload, GST invoices, payments, reminders, all dashboards and performance metrics, reports, CSV export, audit viewer, PIN lookup | **Demo 2 – Fri 5 Mar 2027** |
| 3 · Testing & production | W14–W16 | E2E journey, permission matrix, security review, load check, backup restore test, runbook, docs, training | **v1.0 – Fri 26 Mar 2027** |
| Buffer | W17–W18 | Delays, rework, holidays | Ends Fri 9 Apr 2027 |

**CURRENT PHASE:** `Phase 1 · Foundation` ← update this line as the work moves on.

**Team:** Renu (lead dev: repo, reviews, DB + backend, frontend, deployment, CI/CD), Praveen (full stack: tasks, alerts, email, billing),
Nikhil (frontend: UI library, dashboards, Kanban, mobile seller screens), Yogieshwar (iSnap website W1–W8, then seller portal and notifications from W9).

---

## 15. Open decisions — don't hard-code these

Build these behind config or an adapter until they are confirmed:

| Decision | Status |
|---|---|
| Email provider + sending domain (e.g. `alerts@isnap.in`) | Pending: use `EmailAdapter` interface; console/dev adapter locally |
| File storage (Cloudinary vs S3) | Pending: use `StorageAdapter` interface; local disk in dev |
| Final lists of business types, lead sources, rejection reasons | Pending: seed with the blueprint lists, editable in master data |
| SLA days and default price per service/template | Pending: service managers provide; seed placeholders |
| Agreement wording; legal validity of click + OTP | Pending (Legal) |
| GST rules, invoice format, e-invoicing | Pending (Finance, by W10): keep GST logic in one module |
| Red-alert time (09:00 IST proposed) and who is copied on delays | Pending: put it in config, not code |

---

## 16. Decisions log

- **Database:** PostgreSQL + Prisma, replacing the MongoDB option in the DPR. The data is strongly relational.
- **DB hosting:** local Postgres for development; self-hosted Postgres on the Hostinger VPS for production. **Not Neon** (this overrides the blueprint).
- **No Docker** for development or deployment.
- **Architecture:** modular monolith (one React app, one Express API, one database). Modules can be split out later if needed.
- **Roles and permissions (21 Dec 2026):** `User.role` stays as the account type (Admin / Manager / Employee / Seller). Admin can create, edit and delete custom roles (`AppRole`) and permissions, and each user gets one role. Department is the data boundary: a scope is Own / Department / All, and modules can be switched off per department. Job role stays for work assignment only. See `docs/permissions.md`.
- **Lead assignment (30 Dec 2026):** managers assign leads to Sales employees only, those employees follow up, managers create the seller. The simpler lead statuses above replace the blueprint's list. The manager's "lead won" alert is an in-app notification, not an email.
- **Service delivery and tasks (30 Dec 2026):** replaces the automatic task generation, `service.managerId` and rejection-approval rules above.
  - A service belongs to a department (`Service.departmentId`), and its manager works on it. Business Launch and Catalogue belong to Catalog, KAM to KAM.
  - Each service has one active `TaskTemplate`. Managers edit it with the `task-templates.*` permissions, for their own department's services only. It is the only master data managers see; employees see none. The rest is for Admin. Template changes never affect existing tasks.
  - The manager clicks Generate for a purchased service, after onboarding is completed. Managers can also create tasks by hand. Tasks start unassigned.
  - One current assignment per task (`TaskAssignment.activeKey`); old ones stay as history. Only the assignee can accept, reject, start or complete, not even a manager or Admin for them.
  - Reassigning keeps the task's progress. A rejected task can't go straight back to the person who rejected it.
  - An employee with unfinished tasks can't move to another department. Tasks are cancelled with a reason, never deleted.
  - Deadlines count from the start date chosen when generating, in working days (Monday to Saturday).
  - An employee can reject only before accepting, with a reason. The manager then reassigns the same task; there is no approve or deny step. Any unfinished task can be reassigned, with a reason, and its assignment history is kept.
  - Repeating tasks (`TaskSchedule`) are created daily by `repeating-tasks.worker.js`; a schedule can have a regular employee. Rules are in `backend/README.md`.
  - A task is complete when the employee completes it. In-app notifications go to the employee on assignment, and to the department's managers and the seller on completion.
- **Lead assignment (30 Dec 2026):** managers assign leads to Sales employees only, those employees follow up, managers create the seller. The simpler lead statuses above replace the blueprint's list. The manager's "lead won" alert will be an in-app notification in a later phase, not an email.
- **Leads dashboard (30 Dec 2026):** built ahead of Phase 2b at the team's request. Only employees of the Sales department see it, with their own assigned leads; everyone else sees the welcome banner. Each lead counts once, under its current status.
- **Seller documents (30 Dec 2026):** after onboarding, sellers who bought Brand Launch and Setup upload PAN card, GST certificate, bank details with proof, address proof and identity proof. There is no approve/reject step for now, and GST is required. Files are private in Cloudinary (only the reference is stored). Admin can open them, and each view is audit-logged; other staff see progress only, except the employee on the launch task (next entry). Account numbers are encrypted with `DATA_ENCRYPTION_KEY`. Sellers with missing documents get a daily in-app reminder.
- **Seller documents on tasks (31 Dec 2026):** the employee assigned to a Brand Launch and Setup task can view and download all five seller documents and see the full bank details, only while that task is Accepted or In progress. Access ends when it is completed, reassigned or cancelled. Each view and download is audit-logged with the task. Managers see only what is uploaded.
- **Seller task progress (31 Dec 2026):** the seller's Tasks menu is a single read-only page: each purchased service with its progress, and its tasks as New, In Progress, Completed or Delayed. Employee names, rejections, comments and cancelled tasks stay internal.
- **Seller products (31 Dec 2026):** sellers who bought Catalogue Live send CSV or Excel files with product data and Google Drive links to images, as many as they need (`ProductSubmission`). For now only the link and the file itself are checked, not the rows or columns. Files are private. The employee assigned to a Catalogue Live task can open them while the task is Accepted or In progress. Removing a submission hides it, the record stays.
- **In-app notifications (30 Dec 2026):** one shared module; other modules only call `notify()`. The bell checks every 30 seconds (no web sockets). Sales managers get the "lead won" notification here. See `docs/notifications.md`.
- **Seller dashboard (31 Dec 2026):** sellers get their own dashboard, which must fit in one laptop window without scrolling. The sidebar is white for everyone. Upcoming Payments lists service names only, not marketplaces. "Pending Tasks" counts every unfinished task (New, In Progress and Delayed). The support address is in `frontend/src/config/support.js` and is still a placeholder.
- **Profile and settings (31 Dec 2026):** every account opens Profile and Settings from its name in the top bar; Change Password and Logout moved there from the sidebar, and the search box is gone. Users edit only their own name, mobile, gender or contact person, and photo or logo (Admin accounts have no photo). Login email, department and business details stay with Admin. Changing the password logs out the user's other devices. Notification settings are remembered per browser.
- **Loading (31 Dec 2026):** `components/ui/PageLoader.jsx` in the layouts covers a newly opened page with a spinner until its first data has arrived, so new pages need no loading code of their own. Inside a table, card or drawer, use `<Loading />` from `components/ui`; don't write other spinners or "Loading..." texts.
- **Deleting master data (31 Dec 2026):** Admin (`master-data.delete`) can permanently delete services, service groups, marketplaces, segments, whole task templates and single template tasks, but only while nothing uses them. Anything in use is refused with 409 and is deactivated instead. Managers still only edit task templates.
