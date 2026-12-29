import { z } from "zod";

const totals = z.object({ amount: z.number(), gst: z.number(), total: z.number() });

// Matches toView() in the API. Money is in paise.
export const agreementResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
  content: z.string(),
  contentHash: z.string(),
  totalAmount: z.coerce.number(),
  // null for older agreements that have no service order
  summary: z.object({
    oneTime: totals,
    monthly: totals,
    refundableDeposit: z.number(),
    payableNow: z.number(),
    hasCommission: z.boolean(),
  }).nullable(),
});

const signer = z.object({
  signerName: z.string().trim().min(2, "Enter your full name.").max(100),
  accepted: z.boolean().refine(Boolean, "Accept the agreement to continue."),
});

export const signFormSchema = signer.extend({
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code."),
});

const MAX_MB = 10; // same limit as the API

export const uploadFormSchema = signer.extend({
  file: z
    .custom((files) => files?.length === 1, "Choose the signed agreement PDF.")
    .refine((files) => files?.[0]?.type === "application/pdf", "Choose a PDF file.")
    .refine((files) => files?.[0]?.size <= MAX_MB * 1024 * 1024, `The file must be ${MAX_MB} MB or smaller.`),
});
