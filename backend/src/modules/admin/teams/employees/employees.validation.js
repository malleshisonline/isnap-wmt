import { z } from 'zod';

/* ---------- helpers ---------- */

const idSchema = z.string().trim().min(1, 'Invalid id');

// '' from a form field is treated as "not provided"
const blankToUndefined = (schema) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

const optionalNullable = (schema) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.nullable().optional());

// Accepts "male", "Male", "MALE" ...
const upperEnum = (values, message) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toUpperCase() : v),
    z.enum(values, { message })
  );

const urlSchema = z
  .string()
  .trim()
  .max(2048, 'URL is too long')
  .url('Enter a valid URL')
  .refine((v) => /^https?:\/\//i.test(v), 'URL must start with http:// or https://');

/* ---------- field schemas ---------- */

const fullNameSchema = z
  .string({ message: 'Full name is required' })
  .trim()
  .min(2, 'Full name must be at least 2 characters')
  .max(100, 'Full name must be at most 100 characters');

// Stored in upper case so "emp-001" and "EMP-001" cannot both exist
const employeeCodeSchema = z
  .string({ message: 'Employee ID is required' })
  .trim()
  .min(1, 'Employee ID is required')
  .max(30, 'Employee ID must be at most 30 characters')
  .regex(/^[A-Za-z0-9._-]+$/, 'Employee ID can only contain letters, numbers, dot, dash and underscore')
  .transform((v) => v.toUpperCase());

const emailSchema = z
  .string({ message: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254, 'Email is too long');

// 10-digit Indian mobile number; "+91" and spaces/dashes are stripped
const mobileSchema = z
  .string({ message: 'Mobile number is required' })
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^\+91/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'));

// Frontend sends "Employee" or "Manager" (any casing)
const designationSchema = z
  .preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.enum(['employee', 'manager'], { message: 'Designation must be Employee or Manager' })
  )
  .transform((v) => (v === 'manager' ? 'Manager' : 'Employee'));

const departmentIdSchema = z
  .string({ message: 'Department is required' })
  .trim()
  .min(1, 'Department is required');

// publicId values must live in the expected Cloudinary folder, so a request cannot
// point an employee at an unrelated file
const photoPublicIdSchema = z
  .string()
  .trim()
  .regex(/^isnap\/employees\/photos\/[A-Za-z0-9_-]{1,100}$/, 'Invalid profile photo reference');

const proofPublicIdSchema = z
  .string()
  .trim()
  .regex(/^isnap\/employees\/proofs\/[A-Za-z0-9_-]{1,100}$/, 'Invalid address proof reference');

const proofFormatSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.enum(['jpg', 'png', 'pdf'], { message: 'Address proof format must be jpg, png or pdf' })
);

const proofResourceTypeSchema = z.enum(['image', 'raw'], { message: 'Invalid resource type' });

const genderSchema = upperEnum(['MALE', 'FEMALE', 'OTHER'], 'Gender must be Male, Female or Other');
const addressProofTypeSchema = upperEnum(['AADHAAR', 'PAN'], 'Address proof must be Aadhaar or PAN');

// A group of fields must be sent together: all set, all null (clear), or all left out
const allOrNothing = (keys) => (d) => {
  const values = keys.map((k) => d[k]);
  if (values.every((v) => v === undefined)) return true;
  if (values.some((v) => v === undefined)) return false;
  return values.every((v) => v === null) || values.every((v) => v !== null);
};

const PHOTO_KEYS = ['profilePhotoUrl', 'profilePhotoPublicId'];
const PROOF_KEYS = [
  'addressProofType',
  'addressProofPublicId',
  'addressProofFormat',
  'addressProofResourceType',
];

const photoGroupIsValid = allOrNothing(PHOTO_KEYS);
const proofGroupIsValid = allOrNothing(PROOF_KEYS);

// The photo url must be a Cloudinary url that actually contains the publicId
const photoUrlMatchesPublicId = (d) => {
  if (!d.profilePhotoUrl || !d.profilePhotoPublicId) return true;
  try {
    const url = new URL(d.profilePhotoUrl);
    return (
      url.hostname === 'res.cloudinary.com' &&
      decodeURIComponent(url.pathname).includes(`/${d.profilePhotoPublicId}`)
    );
  } catch {
    return false;
  }
};

const photoGroupError = {
  message: 'Profile photo url and publicId must be provided together',
  path: ['profilePhotoPublicId'],
};
const photoMatchError = {
  message: 'Profile photo url does not match the uploaded file',
  path: ['profilePhotoUrl'],
};
const proofGroupError = {
  message:
    'Address proof type, publicId, format and resource type must be provided together',
  path: ['addressProofPublicId'],
};

/* ---------- request schemas ---------- */

// POST /employees
export const createEmployeeSchema = z
  .object({
    fullName: fullNameSchema,
    employeeId: employeeCodeSchema,
    email: emailSchema,
    mobileNumber: mobileSchema,
    designation: designationSchema,
    departmentId: departmentIdSchema,
    gender: optionalNullable(genderSchema),
    profilePhotoUrl: optionalNullable(urlSchema),
    profilePhotoPublicId: optionalNullable(photoPublicIdSchema),
    addressProofType: optionalNullable(addressProofTypeSchema),
    addressProofPublicId: optionalNullable(proofPublicIdSchema),
    addressProofFormat: optionalNullable(proofFormatSchema),
    addressProofResourceType: optionalNullable(proofResourceTypeSchema),
    // New employees start as INVITED (no password yet). Only SUSPENDED is honoured here.
    status: blankToUndefined(upperEnum(['ACTIVE', 'SUSPENDED', 'INVITED'], 'Invalid status')),
  })
  .refine(photoGroupIsValid, photoGroupError)
  .refine(photoUrlMatchesPublicId, photoMatchError)
  .refine(proofGroupIsValid, proofGroupError);

// PATCH /employees/:id   (send only the fields that changed)
export const updateEmployeeSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    employeeId: employeeCodeSchema.optional(),
    email: emailSchema.optional(),
    mobileNumber: mobileSchema.optional(),
    designation: designationSchema.optional(),
    departmentId: departmentIdSchema.optional(),
    gender: optionalNullable(genderSchema),
    profilePhotoUrl: optionalNullable(urlSchema),
    profilePhotoPublicId: optionalNullable(photoPublicIdSchema),
    addressProofType: optionalNullable(addressProofTypeSchema),
    addressProofPublicId: optionalNullable(proofPublicIdSchema),
    addressProofFormat: optionalNullable(proofFormatSchema),
    addressProofResourceType: optionalNullable(proofResourceTypeSchema),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  })
  .refine(photoGroupIsValid, photoGroupError)
  .refine(photoUrlMatchesPublicId, photoMatchError)
  .refine(proofGroupIsValid, proofGroupError);

// PATCH /employees/:id/status
export const updateEmployeeStatusSchema = z.object({
  status: upperEnum(['ACTIVE', 'SUSPENDED'], 'Status must be Active or Suspended'),
});

// :id route param
export const employeeIdParamSchema = z.object({
  id: idSchema,
});

// GET /employees?search=&departmentId=&designation=&status=&page=&limit=
export const listEmployeesQuerySchema = z.object({
  search: blankToUndefined(z.string().trim().max(100)),
  departmentId: blankToUndefined(idSchema),
  designation: blankToUndefined(designationSchema),
  status: blankToUndefined(upperEnum(['ACTIVE', 'SUSPENDED', 'INVITED'], 'Invalid status')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});