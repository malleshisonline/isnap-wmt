import { z } from "zod";

export const PRIORITIES = {
  HIGH: { label: "High", className: "bg-red-50 text-red-700" },
  MEDIUM: { label: "Medium", className: "bg-amber-50 text-amber-800" },
  LOW: { label: "Low", className: "bg-field text-muted" },
};

export const SCOPES = {
  PER_SERVICE: "Once for the whole service",
  PER_MARKETPLACE: "Once for each marketplace",
};

export const REPEATS = {
  NONE: "Does not repeat",
  DAILY: "Every working day",
  WEEKLY: "Every week",
  MONTHLY: "Every month",
};

export const WEEK_DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"]];

const wholeNumber = (label, max) =>
  z.string().trim()
    .regex(/^\d+$/, `${label}: enter a whole number.`)
    .refine((value) => Number(value) <= max, `${label}: the most is ${max}.`);

export const taskSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(200, "Keep the title under 200 characters."),
    instructions: z.string().trim().max(5000, "Keep the instructions under 5000 characters."),
    priority: z.enum(Object.keys(PRIORITIES)),
    dueDays: wholeNumber("Working days", 365),
    scope: z.enum(Object.keys(SCOPES)),
    marketplaceIds: z.array(z.string()),
    repeat: z.enum(Object.keys(REPEATS)),
    weekDays: z.array(z.number()),
    monthDay: z.string().trim(),
    sortOrder: wholeNumber("Order", 9999),
  })
  .refine((task) => task.repeat !== "WEEKLY" || task.weekDays.length > 0, {
    path: ["weekDays"], message: "Choose at least one day.",
  })
  .refine((task) => task.repeat !== "MONTHLY" || (/^\d+$/.test(task.monthDay) && task.monthDay >= 1 && task.monthDay <= 31), {
    path: ["monthDay"], message: "Enter a day from 1 to 31.",
  });

// A new task goes to the end of the list
export const taskToForm = (task, nextOrder) => ({
  title: task?.title ?? "",
  instructions: task?.instructions ?? "",
  priority: task?.priority ?? "MEDIUM",
  dueDays: String(task?.dueDays ?? 1),
  scope: task?.scope ?? "PER_SERVICE",
  marketplaceIds: task?.marketplaces.map((m) => m.id) ?? [],
  repeat: task?.repeat ?? "NONE",
  weekDays: task?.weekDays ?? [],
  monthDay: String(task?.monthDay ?? ""),
  sortOrder: String(task?.sortOrder ?? nextOrder),
});

export const formToPayload = (values) => ({
  ...values,
  instructions: values.instructions || null,
  dueDays: Number(values.dueDays),
  monthDay: values.repeat === "MONTHLY" ? Number(values.monthDay) : null,
  sortOrder: Number(values.sortOrder),
});

export const repeatLabel = ({ repeat, weekDays, monthDay }) => {
  if (repeat === "WEEKLY") {
    return `Every ${WEEK_DAYS.filter(([day]) => weekDays.includes(day)).map(([, name]) => name).join(", ")}`;
  }
  if (repeat === "MONTHLY") return `Every month on day ${monthDay}`;
  return REPEATS[repeat];
};

export const scopeLabel = ({ scope, marketplaces }) =>
  marketplaces.length ? `Only for ${marketplaces.map((m) => m.name).join(", ")}` : SCOPES[scope];

export const dueLabel = ({ dueDays }) =>
  dueDays === 0 ? "Due the same day" : `Due in ${dueDays} working day${dueDays === 1 ? "" : "s"}`;
