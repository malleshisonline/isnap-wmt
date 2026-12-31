export const TASK_STATUSES = {
  UNASSIGNED: { label: "Unassigned", className: "bg-field text-muted" },
  ASSIGNED: { label: "Assigned", className: "bg-blue-50 text-blue-700" },
  ACCEPTED: { label: "Accepted", className: "bg-blue-50 text-blue-700" },
  IN_PROGRESS: { label: "In progress", className: "bg-amber-50 text-amber-800" },
  COMPLETED: { label: "Completed", className: "bg-green-50 text-green-700" },
  REJECTED: { label: "Rejected", className: "bg-red-50 text-red-700" },
  CANCELLED: { label: "Cancelled", className: "bg-field text-muted" },
};

// Plain days (start and due dates) are stored as UTC midnight
export const dayLabel = (value) =>
  new Date(value).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const timeLabel = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const DAY_MS = 24 * 60 * 60 * 1000;

// "YYYY-MM-DD" in India. Sunday is not a working day, so it moves to Monday.
export const firstStartDate = (now = new Date()) => {
  const day = new Date(`${now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}T00:00:00Z`);
  const start = day.getUTCDay() === 0 ? new Date(day.getTime() + DAY_MS) : day;
  return start.toISOString().slice(0, 10);
};

export const marketplaceLabel = ({ name, skuCount }) =>
  skuCount ? `${name} (${skuCount.toLocaleString("en-IN")} SKUs)` : name;

export const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;
