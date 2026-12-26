import { z } from "zod";

export const createSellerSchema = z
  .object({
    sellerName: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email(),
    mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number"),
    contactEmail: z.string().trim().toLowerCase().email().optional(),
    managerId: z.string().min(1),
    leadId: z.string().min(1),
  })
  .strict();