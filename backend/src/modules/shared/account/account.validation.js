import { z } from "zod";

const name = z.string({ error: "Name is required" }).trim().min(2, "Name must be at least 2 characters").max(100, "Name must be at most 100 characters");
// "+91", spaces and dashes are removed
const mobile = z
  .string({ error: "Mobile number is required" })
  .transform((value) => value.replace(/[\s-]/g, "").replace(/^\+91/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"));

const staffSchema = z.strictObject({
  name,
  mobileNumber: mobile,
  gender: z.enum(["MALE", "FEMALE", "OTHER"], { error: "Choose a gender from the list" }).nullable(),
});

// What each account type may change about itself. Everything else (email, department, GST, PAN,
// business name…) is changed by Admin, because access or the signed agreement depends on it.
export const PROFILE_SCHEMAS = {
  ADMIN: z.strictObject({ name }),
  MANAGER: staffSchema,
  EMPLOYEE: staffSchema,
  SELLER: z.strictObject({ name, mobileNumber: mobile, spocName: name, spocMobileNumber: mobile }),
};

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string({ error: "Enter your current password" }).min(1, "Enter your current password").max(128),
    newPassword: z.string({ error: "Enter a new password" }).min(8, "Use at least 8 characters").max(128, "Use 128 characters or fewer"),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ["newPassword"],
    message: "The new password must be different from the current one",
  });
