import { z } from "zod";
import { PRIORITIES } from "../../admin/master-data/task-templates/schemas/taskSchema";

const FINISHED = ["COMPLETED", "CANCELLED"];

export const isFinished = (task) => FINISHED.includes(task.status);

// An employee already has it, so taking it away needs a reason
export const isInHand = (task) => ["ASSIGNED", "ACCEPTED", "IN_PROGRESS"].includes(task.status);

export const HISTORY_STATUSES = {
  PENDING: "Waiting for an answer",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
  REASSIGNED: "Reassigned to someone else",
  CANCELLED: "Task cancelled",
};

export const ACTIVITIES = {
  STARTED: "started the task",
  PROGRESS: "updated the progress",
  COMMENT: "commented",
  COMPLETED: "completed the task",
  CANCELLED: "cancelled the task",
};

export const momentLabel = (value) =>
  new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export const newTaskSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200, "Keep the title under 200 characters."),
  instructions: z.string().trim().max(5000, "Keep the instructions under 5000 characters."),
  priority: z.enum(Object.keys(PRIORITIES)),
  dueDate: z.string().min(1, "Choose a deadline.")
    .refine((day) => !day || new Date(day).getUTCDay() !== 0, "Sunday is not a working day. Choose another day."),
  marketplaceId: z.string(),
});
