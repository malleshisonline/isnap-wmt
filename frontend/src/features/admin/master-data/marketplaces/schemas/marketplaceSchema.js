import { z } from "zod";

export const marketplaceSchema = z.object({
  name: z.string().trim().min(1, "Enter a marketplace name."),
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,20}$/, "Use 2-20 letters, numbers, - or _."),
  type: z.enum(["ECOMMERCE", "QUICK_COMMERCE"]),
  logoUrl: z.string().trim().refine(
    (value) => value === "" || z.string().url().safeParse(value).success,
    "Enter a valid logo URL.",
  ),
  sortOrder: z.coerce.number().int().min(0, "Enter a non-negative sort order."),
});