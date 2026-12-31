import { z } from "zod";
import { listQueryShape, nullable, optionalQuery, text } from "../master-data/catalogue.shared.js";
import { workDate } from "../service-delivery/purchased-services.validation.js";

const { status: _masterStatus, ...listShape } = listQueryShape;

const reason = text("Reason").max(500, "Keep the reason under 500 characters");
const note = nullable(z.string().trim().max(2000, "Keep the note under 2000 characters")).optional();

export const VIEWS = [
  "UNASSIGNED", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED",
  "OVERDUE", // any unfinished task past its deadline
];

export const listTasksSchema = z.object({
  ...listShape,
  view: optionalQuery(z.enum(VIEWS)),
  mine: z.preprocess((value) => value === "true", z.boolean()),
});

export const documentLinkSchema = z.object({
  download: z.preprocess((value) => value === "true", z.boolean()),
});

export const assigneesSchema = z.object({ departmentId: text("Department") });

export const assignSchema = z
  .object({
    taskIds: z.array(text("Task")).min(1, "Choose at least one task").max(100, "Assign up to 100 tasks at a time")
      .transform((ids) => [...new Set(ids)]),
    employeeId: text("Employee"),
    reason: nullable(reason).optional(),
  })
  .strict();

export const reasonSchema = z.object({ reason }).strict();
export const noteSchema = z.object({ note }).strict();
export const commentSchema = z.object({ note: text("Comment").max(2000, "Keep the comment under 2000 characters") }).strict();

export const progressSchema = z
  .object({
    progress: z.number("Enter the progress").int().min(0).max(99, "Use Complete when the task is finished"),
    note,
  })
  .strict();

export const manualTaskSchema = z
  .object({
    title: text("Title").max(200, "Keep the title under 200 characters"),
    instructions: nullable(z.string().trim().max(5000, "Keep the instructions under 5000 characters")).optional(),
    priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
    dueDate: workDate("deadline"),
    marketplaceId: nullable(z.string()).optional(), // one of the purchased service's marketplaces
  })
  .strict();
