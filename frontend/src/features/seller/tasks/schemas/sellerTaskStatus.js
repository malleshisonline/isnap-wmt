// What sellers see. The API already turns the internal statuses into these four.
// `color` is for the chart on the dashboard.
export const SELLER_TASK_STATUSES = {
  NEW: { label: "New", color: "#f2b33d", className: "bg-blue-50 text-blue-700" },
  IN_PROGRESS: { label: "In Progress", color: "#1f7ae0", className: "bg-green-50 text-green-700" },
  DELAYED: { label: "Delayed", color: "#dc2626", className: "bg-red-50 text-red-700" },
  COMPLETED: { label: "Completed", color: "#3fa535", className: "bg-green-100 text-green-800" },
};

// The state of a whole service, worked out from its tasks
export const serviceStatus = ({ total, counts, progress }) => {
  if (total === 0) return { label: "Upcoming", className: "bg-blue-50 text-blue-700" };
  if (counts.COMPLETED === total) return SELLER_TASK_STATUSES.COMPLETED;
  if (progress === 0 && counts.IN_PROGRESS === 0) return { label: "Not started", className: "bg-field text-muted" };
  return SELLER_TASK_STATUSES.IN_PROGRESS;
};
