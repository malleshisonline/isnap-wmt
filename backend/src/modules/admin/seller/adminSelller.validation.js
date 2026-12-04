import { z } from "zod";
import ApiError from "../../../utils/ApiError.js";
import { getSellerLogoUrl, removeSellerLogo } from "./sellerLogo.js";

const nullableText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .optional();

const optionalNumber = (schema) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const sellerServiceSchema = z.object({
  serviceId: z.string().trim().min(1),
  cost: optionalNumber(
    z.coerce.number().finite().min(0).max(99999999.99),
  ),
  duration: nullableText,
  numberOfDays: optionalNumber(z.coerce.number().int().positive()),
  teamName: nullableText,
});

const servicesSchema = z
  .array(sellerServiceSchema)
  .max(50)
  .refine(
    (services) =>
      new Set(services.map((service) => service.serviceId)).size ===
      services.length,
    "A service can only be selected once",
  );

const sellerFields = {
  sellerName: z.string().trim().min(1, "Seller name is required"),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().min(1, "Mobile number is required"),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  businessName: z.string().trim().min(1, "Business name is required"),
  gstNumber: z.string().trim().min(1, "GST number is required"),
  address: nullableText,
  pincode: nullableText,
  city: z.string().trim().min(1, "City is required"),
  referredBy: nullableText,
  stateId: z.string().trim().min(1, "State is required"),
  spocName: z.string().trim().min(1, "SPOC name is required"),
  spocMobile: z.string().trim().min(1, "SPOC mobile number is required"),
  spocEmail: z.string().trim().toLowerCase().email().nullable().optional(),
  leadId: z.preprocess(
    (value) => (value === "" ? null : value),
    z.string().trim().min(1).nullable().optional(),
  ),
  services: servicesSchema.optional(),
};

export const sellerCreateSchema = z.object(sellerFields);
export const sellerSearchSchema = z.object({
  search: z.string().trim().min(1).max(100),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const sellerUpdateSchema = z
  .object({
    ...sellerFields,
    removeBusinessLogo: z.preprocess(
      (value) => {
        if (value === "true") return true;
        if (value === "false") return false;
        return value;
      },
      z.boolean(),
    ),
  })
  .partial();

export const validateSellerBody = (schema) => async (req, res, next) => {
  const body = req.body ?? {};
  if (typeof body.services === "string") {
    try {
      body.services = JSON.parse(body.services);
    } catch {
      if (req.file) {
        try {
          await removeSellerLogo(getSellerLogoUrl(req.file.filename));
        } catch (error) {
          console.error("Could not remove invalid seller logo upload:", error);
        }
      }
      throw new ApiError(400, "Services must be a valid JSON array");
    }
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    if (req.file) {
      try {
        await removeSellerLogo(getSellerLogoUrl(req.file.filename));
      } catch (error) {
        console.error("Could not remove invalid seller logo upload:", error);
      }
    }

    const details = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    throw new ApiError(400, "Validation failed", details);
  }

  req.body = result.data;
  next();
};