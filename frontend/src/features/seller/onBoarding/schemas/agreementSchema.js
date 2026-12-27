import { z } from "zod";

// Match this to what your toView() returns
export const agreementResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
  content: z.string(),
  contentHash: z.string(),
  totalAmount: z.coerce.number(),
});

export const signFormSchema = z.object({
  signerName: z.string().trim().min(2, "Enter your full name."),
  accepted: z.boolean().refine(Boolean, "Accept the agreement to continue."),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code."),
});
