import { z } from "zod";

export const DESIGNATIONS = [
  { value: "Employee", label: "Employee" },
  { value: "Manager", label: "Manager" },
];

// value = what the API stores and returns, label = what the admin sees
export const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

// The backend currently supports only these two (AddressProofType enum)
export const PROOF_TYPES = [
  { value: "AADHAAR", label: "Aadhaar" },
  { value: "PAN", label: "PAN" },
];

export const PROFILE_MAX = 2; // MB
export const PROOF_MAX = 5; // MB

export const ACCOUNT_STATUSES = {
  INVITED: { label: "Invited", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  ACTIVE: { label: "Active", className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
  SUSPENDED: { label: "Suspended", className: "bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300" },
};

export const employeeSchema = z.object({
  fullName: z.string().trim().min(1, "Employee name is required."),
  employeeId: z.string().trim().min(1, "Employee ID is required."),
  gender: z.enum(GENDERS.map((g) => g.value), { error: "Select the gender." }),
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."),
  designation: z.enum(["Employee", "Manager"], { error: "Select the designation." }),
  departmentId: z.string().min(1, "Select a department."),
  addressProofType: z.union([
    z.literal(""),
    z.enum(PROOF_TYPES.map((t) => t.value)),
  ]),
});

// Email and designation can't change after creation.
export const employeeEditSchema = employeeSchema.omit({ email: true, designation: true });

export const emptyEmployee = {
  fullName: "", employeeId: "", gender: "", email: "", mobileNumber: "",
  designation: "", departmentId: "", addressProofType: "",
};

// API employee -> form values.
// The API returns enums in upper case (MALE, AADHAAR) and the department as
// { id, name }, so normalise here.
export const toFormValues = (e) => ({
  fullName: e.fullName ?? "",
  employeeId: e.employeeId ?? "",
  gender: (e.gender ?? "").toUpperCase(),
  email: e.email ?? "",
  mobileNumber: e.mobileNumber ?? "",
  designation: e.designation ?? "",
  departmentId: e.departmentId ?? e.department?.id ?? "",
  addressProofType: (e.addressProofType ?? "").toUpperCase(),
});

export const toEmployeePayload = (v, { photo, proof, isCreate }) => {
  const payload = {
    fullName: v.fullName,
    employeeId: v.employeeId,
    gender: v.gender,
    mobileNumber: v.mobileNumber,
    departmentId: v.departmentId,
  };

  if (isCreate) {
    payload.email = v.email;
    payload.designation = v.designation;
  }

  if (photo) {
    payload.profilePhotoUrl = photo.url;
    payload.profilePhotoPublicId = photo.publicId;
  }

  // The proof type is only sent together with a newly uploaded proof file
  if (proof) {
    payload.addressProofType = v.addressProofType;
    payload.addressProofPublicId = proof.publicId;
    payload.addressProofFormat = proof.format;
    payload.addressProofResourceType = proof.resourceType;
  }

  return payload;
};