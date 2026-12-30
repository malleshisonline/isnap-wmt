import { z } from "zod";

const required = (label) => z.string().trim().min(1, `Enter the ${label}.`);
const matches = (regex, message) => z.string().trim().toUpperCase().regex(regex, message);

export const businessInfoSchema = z
  .object({
    businessName: required("business name"),
    businessType: required("business type"),
    spocName: required("contact person's name"),
    spocMobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number."),
    panNumber: matches(/^[A-Z]{5}\d{4}[A-Z]$/, "Enter a valid PAN, like ABCDE1234F."),
    gstNumber: matches(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN."),
    businessLogoUrl: z.string().trim().url("Upload a business logo."),
    businessLogoPublicId: z.string().trim().min(1, "Upload a business logo."),
    address: required("address"),
    city: required("city"),
    state: z.string().trim().min(1, "Select a state."),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit pincode."),
  })
  .refine((v) => v.gstNumber.slice(2, 12) === v.panNumber, {
    path: ["gstNumber"],
    message: "GSTIN doesn't match the PAN.",
  });

const FIELDS = [
  "businessName", "businessType", "spocName", "spocMobileNumber", "panNumber",
  "gstNumber", "address", "city", "state", "pincode",
];

export const profileToForm = (profile = {}) => ({
  ...Object.fromEntries(FIELDS.map((key) => [key, profile[key] ?? ""])),
  businessLogoUrl: profile.businessLogoUrl ?? "",
  businessLogoPublicId: profile.businessLogoPublicId ?? "",
});

// Drafts may be incomplete, so empty fields are left out
export const toDraftPayload = (values) =>
  Object.fromEntries(
    Object.entries(values)
      .map(([key, value]) => {
        const text = value.trim();
        return [key, key === "panNumber" || key === "gstNumber" ? text.toUpperCase() : text];
      })
      .filter(([, value]) => value !== ""),
  );
