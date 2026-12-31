import { z } from "zod";

// Same rules as the API (backend/src/modules/shared/account/account.validation.js)
const name = z.string().trim().min(2, "Enter at least 2 characters.").max(100, "Use 100 characters or fewer.");
const mobile = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, "").replace(/^\+91/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."));
const gender = z.enum(["", "MALE", "FEMALE", "OTHER"]).transform((value) => value || null);

const NAME = { name: "name", label: "Full Name", schema: name, autoComplete: "name" };
const MOBILE = { name: "mobileNumber", label: "Mobile Number", schema: mobile, type: "tel", autoComplete: "tel" };
const GENDER = {
  name: "gender", label: "Gender", schema: gender, optional: true,
  options: [["", "Not set"], ["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]],
};
const STAFF = [NAME, MOBILE, GENDER];

// The fields each account type can edit
export const EDITABLE = {
  ADMIN: [NAME],
  MANAGER: STAFF,
  EMPLOYEE: STAFF,
  SELLER: [
    NAME,
    MOBILE,
    { name: "spocName", label: "Contact Person (SPOC)", schema: name },
    { name: "spocMobileNumber", label: "Contact Person's Mobile", schema: mobile, type: "tel" },
  ],
};

export const profileSchema = (role) => z.object(Object.fromEntries(EDITABLE[role].map((field) => [field.name, field.schema])));

// Shown, but only Admin can change them
export const readOnlyFacts = (profile) => {
  const facts = [["Login Email", profile.email]];
  if (profile.role === "SELLER") {
    const address = [profile.address, profile.city, profile.state, profile.pincode].filter(Boolean).join(", ");
    facts.push(
      ["Business Name", profile.businessName], ["Business Type", profile.businessType],
      ["GST Number", profile.gstNumber], ["PAN Number", profile.panNumber], ["Business Address", address],
    );
  } else if (profile.role !== "ADMIN") {
    facts.push(["Employee ID", profile.employeeCode], ["Department", profile.department], ["Designation", profile.designation]);
  }
  return facts;
};

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "Use at least 8 characters.").max(128, "Use 128 characters or fewer."),
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match." })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ["newPassword"], message: "Choose a password you are not using now." });
