import { z } from "zod";
import { emptyToUndefined } from "../../../../utils/zod.helpers.js";

// "  andhra   pradesh " -> "andhra pradesh"
const stateName = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(2, "State name must be at least 2 characters")
      .max(100, "State name must be at most 100 characters"),
  );

export const createStateSchema = z
  .object({
    name: stateName,
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  })
  .strict();

export const updateStateSchema = z
  .object({
    name: stateName.optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const updateStateStatusSchema = z
  .object({ status: z.enum(["ACTIVE", "INACTIVE"]) })
  .strict();

const optional = (schema) => z.preprocess(emptyToUndefined, schema.optional());

export const listStatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: optional(z.string().trim()),
  status: optional(z.enum(["ACTIVE", "INACTIVE"])),
});

export const stateIdParamSchema = z.object({
  id: z.string().trim().min(1, "State id is required"),
});