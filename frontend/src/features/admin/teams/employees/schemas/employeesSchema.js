import { z } from "zod";

export const DESIGNATIONS = [
  { value: "Employee", label: "Employee" },
  { value: "Manager", label: "Manager" },
];
export const GENDERS = ["Male", "Female", "Other"];
export const PROOF_TYPES = ["Aadhaar", "PAN", "Passport", "Voter ID", "Driving Licence"];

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
  gender: z.enum(GENDERS, { error: "Select the gender." }),
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."),
  designation: z.enum(["Employee", "Manager"], { error: "Select the designation." }),
  departmentId: z.string().min(1, "Select a department."),
  addressProofType: z.string(),
});

// Email and designation can't change after creation.
export const employeeEditSchema = employeeSchema.omit({ email: true, designation: true });

export const emptyEmployee = {
  fullName: "", employeeId: "", gender: "", email: "", mobileNumber: "",
  designation: "", departmentId: "", addressProofType: "",
};

export const toFormValues = (e) => ({
  fullName: e.fullName ?? "",
  employeeId: e.employeeId ?? "",
  gender: e.gender ?? "",
  email: e.email ?? "",
  mobileNumber: e.mobileNumber ?? "",
  designation: e.designation ?? "",
  departmentId: e.departmentId ?? "",
  addressProofType: e.addressProofType ?? "",
});

// The API takes multipart form data (the files go in as real files).
// export const toFormData = (v, { photo, proof, isCreate }) => {
//   const fd = new FormData();
//   const set = (key, value) => value !== "" && value != null && fd.append(key, value);

//   ["fullName", "employeeId", "gender", "mobileNumber", "departmentId", "addressProofType"].forEach((k) => set(k, v[k]));
//   if (isCreate) {
//     set("email", v.email);
//     set("designation", v.designation);
//   }
//   if (photo) fd.append("profilePhoto", photo);
//   if (proof) fd.append("addressProof", proof);
//   return fd;
// };

export const toEmployeePayload = (v, { photo, proof, employee, isCreate }) => {
  const payload = {
    fullName: v.fullName,
    employeeId: v.employeeId,
    gender: v.gender,
    mobileNumber: v.mobileNumber,
    departmentId: v.departmentId,
    addressProofType: v.addressProofType,
  };

  if (isCreate) {
    payload.email = v.email;
    payload.designation = v.designation;
  }

  // Preserve existing uploads during edit if no replacement is selected.
  if (photo) {
    payload.profilePhotoUrl = photo.url;
    payload.profilePhotoId = photo.id;
  } else if (!isCreate) {
    payload.profilePhotoUrl = employee?.profilePhotoUrl;
    payload.profilePhotoId = employee?.profilePhotoId;
  }

  if (proof) {
    payload.addressProofUrl = proof.url;
    payload.addressProofId = proof.id;
  } else if (!isCreate) {
    payload.addressProofUrl = employee?.addressProofUrl;
    payload.addressProofId = employee?.addressProofId;
  }

  return payload;
};