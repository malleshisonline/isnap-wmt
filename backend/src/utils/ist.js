// Jobs follow the Indian clock, whatever the server's own time zone is.
const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const START_HOUR_IST = 9; // daily reminders are not sent at night

export const istHour = (now = new Date()) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(now));

export const istDate = (now) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now); // YYYY-MM-DD

// The moments the Indian day of `now` starts and ends
export const istDayRange = (now) => {
  const start = new Date(Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS);
  return { start, end: new Date(start.getTime() + DAY_MS) };
};

export const istDateTime = (value) =>
  value.toLocaleString("en-IN", { timeZone: TIME_ZONE, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
