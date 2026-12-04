import { z } from "zod";

const stateFields = {
  name: z.string().trim().min(1).max(100),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
};

export const stateCreationSchema = z.object(stateFields);

export const stateSearchSchema = z.object({
  search: z.string().trim().min(1).max(100),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const stateUpdateSchema = z
  .object(stateFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one state field must be provided",
  });
