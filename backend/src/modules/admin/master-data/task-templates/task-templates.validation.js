import { z } from "zod";
import { nullable, sortOrder, text } from "../catalogue.shared.js";

const uniqueList = (item) => z.array(item).max(500).default([]).transform((list) => [...new Set(list)]);

// The whole task is sent every time, so its rules are always checked together
export const taskSchema = z
  .object({
    title: text("Title").max(200, "Keep the title under 200 characters"),
    instructions: nullable(z.string().trim().max(5000, "Keep the instructions under 5000 characters")).optional(),
    priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
    dueDays: z
      .number("Enter the number of working days")
      .int("Working days must be a whole number")
      .min(0, "Working days can't be negative")
      .max(365, "Working days can't be more than 365"),
    scope: z.enum(["PER_SERVICE", "PER_MARKETPLACE"]),
    marketplaceIds: uniqueList(text("Marketplace")),
    repeat: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]),
    weekDays: uniqueList(z.number().int().min(1).max(6, "Sunday is not a working day")),
    monthDay: z.number().int().min(1).max(31, "Day of the month must be between 1 and 31").nullable().optional(),
    sortOrder: sortOrder.optional(),
  })
  .strict()
  .refine((task) => task.repeat !== "WEEKLY" || task.weekDays.length > 0, {
    path: ["weekDays"],
    message: "Choose at least one day of the week",
  })
  .refine((task) => task.repeat !== "MONTHLY" || task.monthDay, {
    path: ["monthDay"],
    message: "Enter the day of the month",
  })
  // Values left over from another choice in the form are dropped, never saved
  .transform((task) => ({
    ...task,
    marketplaceIds: task.scope === "PER_MARKETPLACE" ? task.marketplaceIds : [],
    weekDays: task.repeat === "WEEKLY" ? task.weekDays.sort((a, b) => a - b) : [],
    monthDay: task.repeat === "MONTHLY" ? task.monthDay : null,
  }));
