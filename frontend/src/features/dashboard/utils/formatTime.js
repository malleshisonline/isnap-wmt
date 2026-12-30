const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// "Just now", "5m ago", "2h ago", "3d ago", then the date
export const timeAgo = (value) => {
  const age = Date.now() - new Date(value).getTime();
  if (age < MINUTE) return "Just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)}m ago`;
  if (age < DAY) return `${Math.floor(age / HOUR)}h ago`;
  if (age < 7 * DAY) return `${Math.floor(age / DAY)}d ago`;
  return new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium" });
};

// "Today, 10:00 am", "Tomorrow, 10:00 am" or "2 Jan 2027, 10:00 am"
export const followUpTime = (value) => {
  const date = new Date(value);
  const days = Math.round((new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
  const day =
    { "-1": "Yesterday", 0: "Today", 1: "Tomorrow" }[days] ??
    date.toLocaleDateString("en-IN", { dateStyle: "medium" });
  return `${day}, ${date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
};
