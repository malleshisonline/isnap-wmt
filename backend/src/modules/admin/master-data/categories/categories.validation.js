import { z } from 'zod';

/* ---------- helpers ---------- */

const idSchema = z.string().trim().min(1, 'Invalid id');

// '' from a form field is treated as "not provided"
const blankToUndefined = (schema) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

const optionalNullable = (schema) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.nullable().optional());

// Accepts "active", "Active", "ACTIVE" ...
const upperEnum = (values, message) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toUpperCase() : v),
    z.enum(values, { message })
  );

/* ---------- field schemas ---------- */

const nameSchema = z
  .string({ message: 'Category name is required' })
  .trim()
  .min(2, 'Category name must be at least 2 characters')
  .max(100, 'Category name must be at most 100 characters')
  .transform((v) => v.replace(/\s+/g, ' '));

const statusSchema = upperEnum(['ACTIVE', 'INACTIVE'], 'Status must be Active or Inactive');

const csvUrlSchema = z
  .string()
  .trim()
  .max(2048, 'URL is too long')
  .url('Enter a valid URL')
  .refine((v) => /^https:\/\//i.test(v), 'URL must start with https://');

// Must live in the categories CSV folder, so a request cannot point a category
// at an unrelated file
const csvPublicIdSchema = z
  .string()
  .trim()
  .regex(/^isnap\/categories\/csv\/[A-Za-z0-9._-]{1,150}$/, 'Invalid CSV file reference')
  .refine((v) => !v.includes('..'), 'Invalid CSV file reference');

// csvUrl and csvPublicId go together: both set, both null (clear), or both left out
const CSV_KEYS = ['csvUrl', 'csvPublicId'];

const csvGroupIsValid = (d) => {
  const values = CSV_KEYS.map((k) => d[k]);
  if (values.every((v) => v === undefined)) return true;
  if (values.some((v) => v === undefined)) return false;
  return values.every((v) => v === null) || values.every((v) => v !== null);
};
const csvGroupError = {
  message: 'CSV link and CSV file reference must be provided together',
  path: ['csvPublicId'],
};

// The url must be a Cloudinary url that actually contains the publicId
const csvUrlMatchesPublicId = (d) => {
  if (!d.csvUrl || !d.csvPublicId) return true;
  try {
    const url = new URL(d.csvUrl);
    return (
      url.hostname === 'res.cloudinary.com' &&
      decodeURIComponent(url.pathname).includes(`/${d.csvPublicId}`)
    );
  } catch {
    return false;
  }
};
const csvMatchError = {
  message: 'CSV link does not match the uploaded file',
  path: ['csvUrl'],
};

/* ---------- request schemas ---------- */

// POST /categories
export const createCategorySchema = z
  .object({
    name: nameSchema,
    status: blankToUndefined(statusSchema),
    csvUrl: optionalNullable(csvUrlSchema),
    csvPublicId: optionalNullable(csvPublicIdSchema),
  })
  .refine(csvGroupIsValid, csvGroupError)
  .refine(csvUrlMatchesPublicId, csvMatchError);

// PATCH /categories/:id   (send only the fields that changed)
export const updateCategorySchema = z
  .object({
    name: nameSchema.optional(),
    csvUrl: optionalNullable(csvUrlSchema),
    csvPublicId: optionalNullable(csvPublicIdSchema),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  })
  .refine(csvGroupIsValid, csvGroupError)
  .refine(csvUrlMatchesPublicId, csvMatchError);

// PATCH /categories/:id/status
export const updateCategoryStatusSchema = z.object({
  status: statusSchema,
});

// :id route param
export const categoryIdParamSchema = z.object({
  id: idSchema,
});

// GET /categories?search=&status=&page=&limit=
export const listCategoriesQuerySchema = z.object({
  search: blankToUndefined(z.string().trim().max(100)),
  status: blankToUndefined(statusSchema),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});