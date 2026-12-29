import { z } from "zod";

export const segmentSchema = z.object({
  name: z.string().trim().min(1, "Enter a segment name."),
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,20}$/, "Use 2-20 letters, numbers, - or _."),
  sortOrder: z.coerce.number().int().min(0, "Enter a non-negative sort order."),
});
