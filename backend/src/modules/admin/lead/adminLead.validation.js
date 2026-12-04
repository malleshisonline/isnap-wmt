import { z } from "zod";

const nullableText = z.string().trim().nullable().optional();
const leadFields = {
  customerName: z.string().trim().min(1, "Customer name is required"),
  phone: z.string().trim().min(1, "Phone is required"),
  email: z.string().trim().toLowerCase().email(),
  businessName: nullableText,
  businessType: nullableText,
  source: z
    .enum(["SOCIAL_MEDIA", "WEBSITE", "REFERRAL", "COLD_CALL", "OTHER"])
    .optional(),
  referredBy: nullableText,
  details: nullableText,
  status: z.enum(["NEW", "CONTACTED", "FOLLOW_UP", "LOST"]).optional(),
  followUpAt: z.coerce.date().nullable().optional(),
  lostReason: nullableText,
};

export const leadCreationSchema = z.object(leadFields);

export const leadSearchSchema = z.object({
  search: z.string().trim().min(1).max(100),
  status: z.enum(["NEW", "CONTACTED", "FOLLOW_UP", "WON", "LOST"]).optional(),
});

export const leadUpdateSchema = z
  .object(leadFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one lead field must be provided",
  });