# In-app notifications

One shared module (`backend/src/modules/shared/notifications`) stores them; the bell and the Notifications page show them for every role.

## Add one from any module

```js
import { notify } from "../../shared/notifications/notifications.service.js";

await notify({
  userId,                 // User id (not Employee id)
  type: "TASK_ASSIGNED",
  title: "New task assigned to you",
  body: "Create the catalogue for SK Fashions.",
  path: "tasks",          // page without the role; the web app adds /employee, /seller...
}, tx);                   // pass the transaction, so it is saved together with the change
```

- Pass an array to notify several people.
- In a job, set a `dedupeKey` that names the event (for example `bill:<id>:due`), so a repeated run sends nothing twice.
- For an icon, add the type to `NotificationItem.jsx`; without one it shows the bell.

## What is sent today

| Type | Who | When |
|---|---|---|
| `LEAD_ASSIGNED` | New lead owner | On assignment; one message for a bulk assignment |
| `LEAD_WON` | Managers of the lead owner's department | When a lead becomes Won |
| `FOLLOW_UP_SOON` / `FOLLOW_UP_MISSED` | Lead owner | Within the hour before / one hour after the planned time |
| `FOLLOW_UP_TODAY` | Lead owner | Daily from 09:00 IST, when something is planned or overdue |
| `BILL_REMINDER` | Seller | With each bill email: issued, 3 days before, due day, daily while overdue |
| `TASK_ASSIGNED` | Employee who gets the task | When a manager assigns or reassigns it; one message for a bulk assignment. Also when the daily job creates their repeating tasks: one message per run |
| `TASK_COMPLETED` | Managers of the task's department, and the seller who bought the service | When the employee completes it |
| `DOCUMENTS_PENDING` | Seller who bought Brand Launch | Daily from 09:00 IST until all documents are uploaded |

`jobs/notification.worker.js` runs every 5 minutes; bills go through `jobs/billing.worker.js` every hour.

New notifications play a short sound, once for all open tabs; users switch it off in the bell pop-up, on the Notifications page or in Settings (remembered per browser). Settings can also switch notifications off: that hides the count and mutes the sound, but they are still saved.

The bell calls `GET /notifications/latest` every 30 seconds. That route does not extend the login session, so idle logout still works.
