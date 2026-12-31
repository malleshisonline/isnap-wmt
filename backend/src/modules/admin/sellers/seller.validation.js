import { z } from "zod";
import { DOCUMENT_TYPES } from "../../seller/documents/documents.config.js";
import { validate } from "../../../middlewares/validate.middleware.js";

const mobile = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

const gst = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    "Enter a valid GST number",
  );

// multipart sends "" for untouched inputs
const optionalText = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().optional(),
);

const baseFields = {
  businessName: z.string().trim().min(1, "Business name is required"),
  sellerName: z.string().trim().min(1, "Seller name is required"),
  mobileNumber: mobile,
  spocName: z.string().trim().min(1, "SPOC name is required"),
  spocMobileNumber: mobile,
  state: z.string().trim().min(1, "State is required"),
  city: z.string().trim().min(1, "City is required"),
  gstNumber: gst,
  referredBy: optionalText,
  address: optionalText,
  combinedMonthlySales: z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.coerce.number().nonnegative("Monthly sales must be 0 or more").max(9999999999).optional(),
  ),
};

export const createSellerSchema = z
  .object({
    ...baseFields,
    email: z.string().trim().toLowerCase().email("Valid email is required"),
    leadId: optionalText,
  })
  .strict();

// email and leadId cannot be changed after creation
export const updateSellerSchema = z
  .object(baseFields)
  .partial()
  .strict();

export const updateSellerStatusSchema = z
  .object({ accountStatus: z.enum(["ACTIVE", "SUSPENDED"]) })
  .strict();

const emptyToUndefined = (v) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

export const listSellersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  status: z.enum(["INVITED", "ACTIVE", "SUSPENDED"]).optional(),
});

export const sellerIdParamSchema = z.object({
  id: z.string().trim().min(1, "Seller id is required"),
});

export const sellerDocumentParamSchema = sellerIdParamSchema.extend({
  type: z.enum(DOCUMENT_TYPES),
});
