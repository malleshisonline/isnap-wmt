import { z } from "zod";

const categoryFields = {
  name: z.string().trim().min(1).max(100),
  sampleCsvUrl: z.string().trim().url().nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
};

export const categoryCreationSchema = z.object(categoryFields);

export const categorySearchSchema = z.object({
  search: z.string().trim().min(1).max(100),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const categoryUpdateSchema = z
  .object(categoryFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one category field must be provided",
  });
