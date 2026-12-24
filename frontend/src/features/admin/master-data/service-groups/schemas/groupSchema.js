import { z } from "zod";

export const groupSchema = z.object({
  name: z.string().trim().min(1, "Enter a group name."),
  description: z.string().trim(),
  sortOrder: z.coerce.number().int().min(0, "Enter a non-negative sort order."),
});
