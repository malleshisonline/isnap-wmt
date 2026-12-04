import { z } from "zod";

const serviceFields = {
  name: z.string().trim().min(1).max(100),
  code: z.string().trim().min(1).max(50),
  cost: z.coerce.number().finite().min(0).max(99999999.99),
  durationDays: z.coerce.number().int().positive(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
};

export const serviceCreationSchema = z.object(serviceFields);

export const serviceSearchSchema = z.object({
  search: z.string().trim().min(1).max(100),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const serviceUpdateSchema = z
  .object(serviceFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one service field must be provided",
  });
