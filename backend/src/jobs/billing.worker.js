// Monthly bills and their reminders. Hourly, so a restart or a missed run is caught up the same day.
import { runBilling } from "../modules/seller/bills/billing.service.js";

const EVERY_MS = 60 * 60 * 1000;
const START_HOUR_IST = 9; // no billing emails at night

let busy = false;
let timer;

const istHour = () =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date()));

async function run() {
  if (busy || istHour() < START_HOUR_IST) return;
  busy = true;
  try {
    const { issued, reminders } = await runBilling();
    if (issued || reminders) console.log(`Billing worker: ${issued} bill(s), ${reminders} email(s) queued`);
  } catch (err) {
    console.error("Billing worker:", err.message);
  } finally {
    busy = false;
  }
}

export function startBillingWorker() {
  if (timer) return;
  void run();
  timer = setInterval(() => void run(), EVERY_MS);
}
