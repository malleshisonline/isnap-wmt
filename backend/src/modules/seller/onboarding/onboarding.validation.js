import { z } from "zod";

export const tokenSchema = z.object({ token: z.string().min(20).max(200) }).strict();

export const emailSchema = z
  .object({ email: z.string().trim().toLowerCase().email() })
  .strict();

// ---- Task 4: business info ----
// Empty strings are stored as null
const optional = (schema) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), schema.nullable().optional());

const text = (max) => z.string().trim().min(2).max(max);
const code = (regex, message) => z.string().trim().toUpperCase().regex(regex, message);

export const businessSchema = z
  .object({
    submit: z.boolean().default(false),
    businessName: optional(text(150)),
    businessType: optional(text(60)),
    spocName: optional(text(100)),
    spocMobileNumber: optional(z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number")),
    address: optional(text(300)),
    state: optional(text(60)),
    city: optional(text(60)),
    pincode: optional(z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code")),
    gstNumber: optional(code(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Invalid GSTIN")),
    panNumber: optional(code(/^[A-Z]{5}\d{4}[A-Z]$/, "Invalid PAN")),
    businessLogoUrl: z.string().url().optional(),
    businessLogoPublicId: z.string().trim().min(1, "Business logo public ID cannot be empty").optional(),
  })
  .strict();

// Needed to submit. Change after your manager confirms.
export const REQUIRED_BUSINESS_FIELDS = [
  "businessName", "businessType", "spocName", "spocMobileNumber",
  "address", "state", "city", "pincode", "gstNumber","businessLogoUrl","businessLogoPublicId"
];


// ---- Task 5: service selection ----
export const servicesSchema = z
  .object({
    selections: z
      .array(z.object({
        serviceId: z.string().min(1),
        tierId: z.string().optional(),
        durationMonths: z.number().int().positive().optional(),
        marketplaceIds: z.array(z.string().min(1)).default([]),
        productCount: z.number().int().positive().optional(),
        imageCreation: z.boolean().default(false),
      }).strict())
      .min(1, "Select at least one service")
      .max(50)
      .refine((rows) => new Set(rows.map((row) => row.serviceId)).size === rows.length, "Duplicate services"),
  })
  .strict();


  // ---- Task 6: agreement ----
export const signSchema = z
  .object({
    agreementId: z.string().min(1),
    contentHash: z.string().length(64),
    signerName: z.string().trim().min(2).max(100),
    accepted: z.literal(true),
    otp: z.string().regex(/^\d{6}$/),
  })
  .strict();