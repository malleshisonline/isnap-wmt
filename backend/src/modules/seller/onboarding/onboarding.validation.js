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
const isUnique = (rows, key) => new Set(rows.map((row) => row[key])).size === rows.length;

export const servicesSchema = z
  .object({
    selections: z
      .array(z.object({
        serviceId: z.string().min(1),
        pricingPlanId: z.string().min(1),
        marketplaces: z
          .array(z.object({
            marketplaceId: z.string().min(1),
            // Only for plans priced per SKU
            skuCount: z.number().int().positive().max(100_000).optional(),
          }).strict())
          .max(100)
          .refine((rows) => isUnique(rows, "marketplaceId"), "Duplicate marketplaces")
          .default([]),
      }).strict())
      .min(1, "Select at least one service")
      .max(50)
      .refine((rows) => isUnique(rows, "serviceId"), "Duplicate services"),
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

// Form fields sent with the uploaded file, so every value is text
export const uploadSignedSchema = signSchema
  .omit({ otp: true })
  .extend({ accepted: z.literal("true") });

// ---- Task 7: payment ----
// The three values Razorpay Checkout returns after a payment
export const verifyPaymentSchema = z
  .object({
    razorpay_order_id: z.string().regex(/^order_\w{1,50}$/),
    razorpay_payment_id: z.string().regex(/^pay_\w{1,50}$/),
    razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

// ---- Task 9: password ----
// Same rule as staff invitations
export const passwordSchema = z.object({ password: z.string().min(12).max(128) }).strict();
