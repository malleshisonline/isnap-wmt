// On which days a repeating task is due to be created. Only calculates, no database.
import { addDays } from "../../seller/bills/bill.dates.js";
import { isWorkingDay } from "./working-days.js";

const lastDayOfMonth = (day) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate();

const later = (a, b) => (a > b ? a : b);

function repeatsOn({ repeat, weekDays, monthDay }, day) {
  if (repeat === "DAILY") return isWorkingDay(day);
  if (repeat === "WEEKLY") return weekDays.includes(day.getUTCDay());
  // Day 31 means the last day in shorter months. May be a Sunday: the task is then created on Monday.
  return day.getUTCDate() === Math.min(monthDay, lastDayOfMonth(day));
}

const firstUnchecked = ({ startDate, checkedOn }) => (checkedOn ? later(startDate, addDays(checkedOn, 1)) : startDate);

// The latest day since the last check, or null. After downtime this gives one task, not one per missed day.
export function dueDay(schedule, today) {
  const from = firstUnchecked(schedule);
  for (let day = today; day >= from; day = addDays(day, -1)) {
    if (repeatsOn(schedule, day)) return day;
  }
  return null;
}

// The next day a task will be created, or null when the schedule has ended
export function nextDay(schedule) {
  let day = firstUnchecked(schedule);
  while (!repeatsOn(schedule, day)) day = addDays(day, 1); // at most a month
  if (!isWorkingDay(day)) day = addDays(day, 1);
  return schedule.endDate && day > schedule.endDate ? null : day;
}
