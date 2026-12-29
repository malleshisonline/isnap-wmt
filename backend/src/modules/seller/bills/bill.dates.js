// Billing days are Indian calendar days, stored as UTC midnight (Prisma @db.Date).
const DAY_MS = 24 * 60 * 60 * 1000;

const istDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD

export const toBillingDay = (instant) => new Date(`${istDay.format(instant)}T00:00:00Z`);

export const addDays = (day, count) => new Date(day.getTime() + count * DAY_MS);

export const daysBetween = (from, to) => Math.round((to - from) / DAY_MS);

// 31 January + 1 month = the last day of February
export function addMonths(day, count) {
  const month = day.getUTCMonth() + count;
  const lastDay = new Date(Date.UTC(day.getUTCFullYear(), month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(day.getUTCFullYear(), month, Math.min(day.getUTCDate(), lastDay)));
}
