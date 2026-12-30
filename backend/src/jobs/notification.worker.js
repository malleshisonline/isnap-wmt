// Reminders in the bell: lead follow-ups and missing seller documents.
// Monthly bills are handled by the billing worker, together with their emails.
import { runFollowUpReminders } from "../modules/admin/leads/lead.notifications.js";
import { remindMissingDocuments } from "../modules/seller/documents/documents.reminders.js";

const EVERY_MS = 5 * 60 * 1000;
const JOBS = { "follow-ups": runFollowUpReminders, documents: remindMissingDocuments };

let busy = false;
let timer;

async function run() {
  if (busy) return;
  busy = true;
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      const count = await job();
      if (count) console.log(`Notification worker: ${count} ${name} reminder(s)`);
    } catch (err) {
      console.error(`Notification worker (${name}):`, err.message);
    }
  }
  busy = false;
}

export function startNotificationWorker() {
  if (timer) return;
  void run();
  timer = setInterval(() => void run(), EVERY_MS);
}
