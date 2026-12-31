// Creates the tasks of repeating schedules. Hourly, so a restart or a missed run is caught up the same day.
import { createDueTasks } from "../modules/admin/service-delivery/repeating-tasks.service.js";

const EVERY_MS = 60 * 60 * 1000;

let busy = false;
let timer;

async function run() {
  if (busy) return;
  busy = true;
  try {
    const created = await createDueTasks();
    if (created) console.log(`Repeating tasks worker: ${created} task(s) created`);
  } catch (err) {
    console.error("Repeating tasks worker:", err.message);
  } finally {
    busy = false;
  }
}

export function startRepeatingTasksWorker() {
  if (timer) return;
  void run();
  timer = setInterval(() => void run(), EVERY_MS);
}
