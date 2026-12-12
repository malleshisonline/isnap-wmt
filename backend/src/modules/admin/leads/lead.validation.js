import { z } from "zod";
import pkg from "@prisma/client";

const { LeadSource, LeadStatus } = pkg;

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number");

const optionalText = (max = 500) => z.string().trim().max(max).nullable().optional();

// WON is set only by seller conversion, so it is never accepted from the API
const manualStatus = z.nativeEnum(LeadStatus).refine((s) => s !== "WON", {
  message: "WON can only be set by converting the lead to a seller",
});

export const createLeadSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone,
  email: z.string().trim().toLowerCase().email(),
  businessName: optionalText(150),
  businessType: optionalText(100),
  source: z.nativeEnum(LeadSource).optional(),
  referredBy: optionalText(100),
  details: optionalText(2000),
  teamId: z.string().min(1),
  followUpAt: z.coerce.date().nullable().optional(),
});

export const updateLeadSchema = createLeadSchema
  .partial()
  .extend({
    status: manualStatus.optional(),
    lostReason: optionalText(500),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "At least one field is required",
  });

export const leadIdParamSchema = z.object({ id: z.string().min(1) });

export const listLeadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(LeadStatus).optional(),
  source: z.nativeEnum(LeadSource).optional(),
  teamId: z.string().optional(),
  search: z.string().trim().optional(),
  followUpFrom: z.coerce.date().optional(),
  followUpTo: z.coerce.date().optional(),
  sortBy: z.enum(["createdAt", "followUpAt", "customerName"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});