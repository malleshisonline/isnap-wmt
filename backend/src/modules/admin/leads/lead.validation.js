import { z } from "zod";
import pkg from "@prisma/client";
import { emptyToUndefined } from "../../../utils/zod.helpers.js";

const { FollowUpMode, LeadContactOutcome, LeadSource, LeadStatus } = pkg;

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number");

const optionalText = (max = 500) => z.string().trim().max(max).nullable().optional();

export const createLeadSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone,
  email: z.string().trim().toLowerCase().email(),
  businessName: optionalText(150),
  businessType: optionalText(100),
  source: z.nativeEnum(LeadSource).optional(),
  referredBy: optionalText(100),
  details: optionalText(2000),
  followUpAt: z.coerce.date().nullable().optional(),
  followUpMode: z.nativeEnum(FollowUpMode).nullable().optional(),
});

// Not in createLeadSchema: that one also checks import files, which can't assign leads.
const assignedToId = z.string().min(1).optional(); // an Employee id

export const createLeadBodySchema = createLeadSchema.extend({ assignedToId });

export const addFollowUpSchema = z
  .object({
    mode: z.nativeEnum(FollowUpMode),
    outcome: z.nativeEnum(LeadContactOutcome),
    notes: z.string().trim().min(1, "Enter what was discussed.").max(2000),
    nextFollowUpAt: z.coerce.date().nullable().optional(),
    nextMode: z.nativeEnum(FollowUpMode).nullable().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.outcome !== "FOLLOW_UP_REQUIRED") return;
    if (!d.nextFollowUpAt || d.nextFollowUpAt <= new Date()) {
      ctx.addIssue({
        code: "custom",
        path: ["nextFollowUpAt"],
        message: "Choose a future date and time.",
      });
    }
  });

export const updateLeadSchema = createLeadSchema
  .partial()
  .extend({
    status: z.nativeEnum(LeadStatus).optional(),
    contactOutcome: z.nativeEnum(LeadContactOutcome).nullable().optional(),
    lostReason: optionalText(500),
    assignedToId,
    // The contact behind a status change, saved together with it as a new history row.
    followUp: addFollowUpSchema.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "At least one field is required",
  });

export const assignLeadsSchema = z.object({
  leadIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one lead.")
    .max(100, "Assign up to 100 leads at a time.")
    .transform((ids) => [...new Set(ids)]),
  assignedToId: z.string("Select a team member.").min(1, "Select a team member."),
});

export const leadIdParamSchema = z.object({ id: z.string().min(1) });

const optional = (schema) => z.preprocess(emptyToUndefined, schema.optional());

export const listLeadsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: optional(z.nativeEnum(LeadStatus)),
    contactOutcome: optional(z.nativeEnum(LeadContactOutcome)),
    source: optional(z.nativeEnum(LeadSource)),
    assignedToId: optional(z.string().max(50)), // an Employee id, or "UNASSIGNED"
    search: optional(z.string().trim().max(100)),
    followUpFrom: optional(z.coerce.date()),
    followUpTo: optional(z.coerce.date()),
    sortBy: z.enum(["createdAt", "followUpAt", "customerName"]).default("createdAt"),
    order: z.enum(["asc", "desc"]).default("desc"),
  })
  .refine(
    (q) => !q.followUpFrom || !q.followUpTo || q.followUpFrom <= q.followUpTo,
    { message: "followUpFrom must be on or before followUpTo" },
  );