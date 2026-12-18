import { z } from "zod";
import { emptyToUndefined } from "../../../../utils/zod.helpers.js";

const text = (label) => z.string().trim().min(1, `${label} is required`);

const serviceFields = {
  name: text("Service name"),
  serviceCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9_-]{2,20}$/,
      "Service code must be 2-20 characters: letters, numbers, - or _",
    ),
  departmentId: text("Department"),
  description: z.string().trim().nullable().optional(),
  defaultCost: z.coerce
    .number()
    .nonnegative("Default cost must be 0 or more")
    .nullable()
    .optional(),
  defaultDuration: z.string().trim().nullable().optional(),
  defaultDays: z.coerce
    .number()
    .int()
    .positive("Default days must be at least 1")
    .nullable()
    .optional(),
};

export const createServiceSchema = z.object(serviceFields).strict();

export const updateServiceSchema = z
  .object(serviceFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const updateServiceStatusSchema = z
  .object({ status: z.enum(["ACTIVE", "INACTIVE"]) })
  .strict();

const optional = (schema) => z.preprocess(emptyToUndefined, schema.optional());

export const listServicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  status: z.preprocess(
    (v) =>
      typeof v === "string" && v.trim() ? v.trim().toUpperCase() : undefined,
    z.enum(["ACTIVE", "INACTIVE"]).optional(),
  ),
  departmentId: z.string().trim().optional(),
});

export const serviceIdParamSchema = z.object({
  id: z.string().trim().min(1, "Service id is required"),
});
