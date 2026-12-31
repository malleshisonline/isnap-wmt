# iSnap WMT Backend — Postman Guide

This guide covers the API routes currently mounted by the backend. It is for local development and testing; it is not an API specification for routes that are not yet mounted.

## Run locally

From the `backend` directory:

```powershell
Copy-Item .env.example .env
npm install
npx prisma generate
npm run db:migrate
npm run db:seed
npm run db:seed:catalog
npm run db:seed:departments
npm run dev
```

Set `DATABASE_URL` and replace the example `SESSION_SECRET` in `.env`. Set `FRONTEND_URL` to the web app origin. For invitation email delivery, configure the SMTP variables with your provider's values; never commit `.env` or paste credentials into Postman or chat.

`npm run db:seed:catalog` safely re-runs to seed the service groups, marketplaces, services, and their pricing from `prisma/seed-catalog.js`. It creates missing service departments (`Catalog` and `KAM`) and leaves existing department records untouched.

`npm run db:seed:teams` is optional test data: the `Catalog` and `KAM` departments, each with a manager and three employees, and their services moved to them. Run it after `db:seed:catalog`. Every account uses `Password@123`, so it refuses to run in production.

`npm run db:seed:departments` adds the KAM, Catalogue, Sales, Tech and Digital Marketing departments with one manager and two employees each, plus one HR account, from `prisma/seed-departments.js`. It is safe to re-run, keeps existing departments and managers, and refuses to run in production.

`npm run db:seed:demo` fills an **empty** local database for a presentation: staff, master data, task templates, and leads, sellers, bills and tasks at every stage. Don't combine it with the other seeds; it runs the catalogue seed itself. It stops without changing anything when users already exist. Restart the backend afterwards.

The API listens on `http://localhost:5000` by default.

## Postman environment

Create a Postman environment with:

| Variable | Local value |
|---|---|
| `baseUrl` | `http://localhost:5000` |
| `adminEmail` | `admin@isnap.local` |
| `adminPassword` | `Password@123` |
| `inviteEmail` | An inbox you control for testing invitations |
| `userId` | Copy from the create-user response |
| `invitationToken` | Copy from the invitation link |

The seeded credentials are for local development only. Change or remove them outside a disposable local database.

### Session cookies

Login uses a server-side session, not a bearer token. After login, Postman should retain the `isnap.sid` cookie for `localhost` and send it on later requests. Keep the host consistent: do not switch between `localhost` and `127.0.0.1`.

## Endpoints

All paths below are relative to `{{baseUrl}}`. JSON requests use `Content-Type: application/json`. `{{baseUrl}}` is `http://localhost:5000`, so for example `GET {{baseUrl}}/api/v1/health` is `GET http://localhost:5000/api/v1/health`.

### Health check

**GET** `/api/v1/health` — no authentication or body.

Example success response:

```json
{
  "success": true,
  "message": "iSNAP API is running",
  "db": "connected"
}
```

### Login

**POST** `/api/v1/auth/login` — no authentication required.

```json
{
  "email": "{{adminEmail}}",
  "password": "{{adminPassword}}"
}
```

The seeded admin is active and email-verified. A successful response is `200`; save the session cookie from the response.

```json
{
  "message": "Login successful.",
  "user": {
    "id": "user-id",
    "name": "System Admin",
    "email": "admin@isnap.local",
    "role": "ADMIN",
    "accountStatus": "ACTIVE"
  }
}
```

Missing fields return `400`; invalid credentials return `401`; an inactive or unverified account returns `403`.

### Current session

**GET** `/api/v1/auth/me` — requires the session cookie from login; no body.

Example response:

```json
{
  "user": {
    "id": "user-id",
    "name": "System Admin",
    "email": "admin@isnap.local",
    "role": "ADMIN",
    "accountStatus": "ACTIVE",
    "emailVerifiedAt": "2026-12-08T00:00:00.000Z"
  }
}
```

### Logout

**POST** `/api/v1/auth/logout` — requires the session cookie; no body.

Example response:

```json
{
  "message": "Logged out successfully."
}
```

### Own account

All account types, login required. Every route works on the logged-in user only.

| Route | What it does |
|---|---|
| **GET** `/api/v1/account/profile` | Own profile |
| **PATCH** `/api/v1/account/profile` | Admin: `name`. Manager and Employee: `name`, `mobileNumber`, `gender` (or `null`). Seller: `name`, `mobileNumber`, `spocName`, `spocMobileNumber`. Any other field returns `400` |
| **PUT** / **DELETE** `/api/v1/account/photo` | Replaces (form field `file`) or removes the profile photo, or the seller's logo. `409` for Admin |
| **POST** `/api/v1/account/change-password` | `currentPassword`, `newPassword`. Logs out the user's other devices |

### Admin dashboard

**GET** `/api/v1/admin/dashboard` — requires a logged-in `ADMIN`; no body.

```json
{
  "message": "Welcome to the admin dashboard."
}
```

Unauthenticated requests return `401`; other roles return `403`.

### List users

**GET** `/api/v1/admin/users` — requires a logged-in `ADMIN`; no body.

Example response:

```json
{
  "users": [
    {
      "id": "user-id",
      "name": "Postman Seller",
      "email": "seller@example.com",
      "role": "SELLER",
      "accountStatus": "INVITED",
      "emailVerifiedAt": null,
      "createdAt": "2026-12-08T00:00:00.000Z"
    }
  ]
}
```

### Create an invited seller

**POST** `/api/v1/admin/users` — requires a logged-in `ADMIN`.

Replace `{{inviteEmail}}` with an inbox you control. The required seller profile fields are shown below.

```json
{
  "name": "Postman Seller",
  "email": "{{inviteEmail}}",
  "role": "SELLER",
  "profile": {
    "businessName": "Postman Test Business",
    "sellerName": "Postman Seller",
    "mobileNumber": "9876543210",
    "contactEmail": "{{inviteEmail}}",
    "spocName": "Test SPOC",
    "spocMobileNumber": "9876543211",
    "state": "Telangana",
    "city": "Hyderabad",
    "gstNumber": "36AAACD1234F1Z5",
    "address": "Test address"
  }
}
```

`201` means the invited user was created. Check `invitationEmailSent`: it can be `false` if SMTP delivery fails; in that case the user remains `INVITED`.

### Create an invited employee

**POST** `/api/v1/admin/users` — requires a logged-in `ADMIN`.

```json
{
  "name": "Postman Employee",
  "email": "{{inviteEmail}}",
  "role": "EMPLOYEE",
  "departmentId": "{{departmentId}}",
  "profile": {
    "employeeCode": "EMP-POSTMAN-01",
    "designation": "Catalog Executive"
  }
}
```

Optional `profile.sellerId` must refer to an existing seller profile.

### Create an invited manager

**POST** `/api/v1/admin/users` — requires a logged-in `ADMIN`.

```json
{
  "name": "Postman Manager",
  "email": "{{inviteEmail}}",
  "role": "MANAGER",
  "departmentId": "{{departmentId}}",
  "profile": {
    "employeeCode": "MGR-POSTMAN-01",
    "designation": "Department Manager"
  }
}
```

Use a unique email address for each create request. `ADMIN` accounts cannot be created through this endpoint.

### Verify an invitation

**GET** `/api/v1/auth/verify-invitation?token={{invitationToken}}` — no session required.

The token is the 64-character raw token in the invitation link. It is single-use and currently expires after 24 hours.

Example valid response:

```json
{
  "valid": true,
  "user": {
    "name": "Postman Seller",
    "email": "seller@example.com",
    "role": "SELLER"
  }
}
```

### Accept an invitation

**POST** `/api/v1/auth/accept-invitation` — no session required.

```json
{
  "token": "{{invitationToken}}",
  "password": "Choose-A-Unique-Password-123"
}
```

The password must be 12–128 characters. Success activates the account; the user can then log in. Invalid, expired, or used tokens return `400`.

### Resend an invitation

**POST** `/api/v1/auth/users/{{userId}}/resend-invitation` — no body.

This route currently has **no authentication middleware**. Use only against a local test database; it must be restricted to admins before production use. It only works for an existing account that is still `INVITED` and has not accepted its invitation. A successful resend returns:

```json
{
  "message": "Invitation email sent successfully."
}
```

### Seller dashboard stub

**GET** `/api/v1/seller/dashboard` — no body.

This currently returns a static welcome message. Authentication is commented out in the route, so it is not a protected seller endpoint yet.

## Service pricing behavior

Admins set up a service in three parts: its details (`/master-data/services`), the marketplaces it is offered on (`PUT /master-data/services/:id/marketplaces`), and its pricing plans (`POST /master-data/services/:id/plans`, `PATCH /master-data/plans/:id`). Marketplaces belong to segments (`/master-data/segments`). A plan is a flat fee, a price per marketplace, a price per SKU, or a commission on monthly sales. Prices are sent and stored in whole paise, and percentages in basis points (1800 = 18%).

Services, service groups, marketplaces, segments and task templates (`DELETE /master-data/task-templates/services/:id` for a whole template, `/tasks/:id` for one task) can be deleted only while nothing uses them; otherwise the API returns 409 and they should be deactivated. Deleting a service also deletes its pricing plans and task template.

A new service starts inactive. It can go live only with a GST rate, an active plan, and a price for every segment it offers; otherwise the API returns 409 with `details.missing`. A change that would leave a live service unsellable is rejected in the same way. Commission slabs start at ₹0, and "above ₹X" is stored as ₹X + 1 paisa.

Saved orders keep their own copy of names, prices, and slabs, so price changes affect only new selections. Once a plan is used in an order, its pricing type and billing cycle are locked.

The agreement source is `templates/agreement.html`. It is rendered with strict Handlebars and converted to A4 PDF by Puppeteer. To add it as a database version, set `AGREEMENT_TEMPLATE_VERSION` to an unused version in `.env` and run `node --env-file=.env scripts/seed-agreement-template.js`. The script creates an unpublished template and never overwrites an existing version. Obtain legal approval before publishing it in Prisma Studio; onboarding requires a published template. Publishing a newer version replaces an existing pending agreement with a voided historical version; signed agreements remain unchanged.

## Razorpay payments

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in `.env`. In the Razorpay dashboard, add a webhook for `https://<api-host>/api/v1/webhooks/razorpay` with the same secret and the events `payment.captured`, `payment.failed` and `refund.processed`. Turn on automatic capture.

Razorpay cannot reach `localhost`, so use a tunnel to test webhooks locally. Without one, the recovery job still finds paid orders: it runs at startup and every 15 minutes, for orders used in the last 3 days. Run it in one server process only.

A second payment for the same agreement is written to the audit log as `payment.duplicate`. Refund it in the Razorpay dashboard.

## Monthly bills

Sellers with a monthly plan get one bill per month for the agreed term, starting the day they finish onboarding. Each bill is due 7 days after it is issued. `src/jobs/billing.worker.js` runs hourly from 09:00 IST and is safe to run twice. It emails the seller when the bill is issued, 3 days before it is due, on the due date and every day after that; Admins get one email when a bill becomes overdue. Suspended sellers are not billed or reminded.

Sellers pay under `/seller/bills` (`GET /api/v1/seller-portal/bills`, `POST /:id/pay`, `POST /:id/verify`).

## Repeating tasks

Generating a service's tasks also saves its repeating tasks as `TaskSchedule` rows. `src/jobs/repeating-tasks.worker.js` runs at startup and hourly, creates the tasks due that day (Indian time) and is safe to run twice.

- No tasks are created on Sundays. A monthly task that falls on a Sunday is created on Monday. Day 31 means the last day of shorter months.
- After downtime each schedule creates one task for the days it missed, not one per day.
- Schedules stop after the plan's term. While the seller is suspended no tasks are created, and those days are not made up for.
- A schedule can have a regular employee, who gets each new task and still accepts or rejects it. They get one notification for all tasks created in a run. If they are inactive or have left the department, the task starts unassigned.

## Invitation/email troubleshooting

- Check the backend terminal for `Invitation email failed: ...` if the response has `"invitationEmailSent": false`.
- `SMTP_HOST` must be a hostname such as `smtp.gmail.com`, not a URL with `https://`.
- For Gmail on port `587`, use a Google App Password and a matching authenticated sender or verified alias.
- After fixing SMTP, resend the existing invited account rather than creating it again; duplicate emails return `409`.
- Never put SMTP credentials in Postman request bodies, source code, or this README.

## Routes not included

Controllers or route files that are not mounted by `src/routes/index.js` are not callable through this API yet. This README lists the routes currently mounted there only.
