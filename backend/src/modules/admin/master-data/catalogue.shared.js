import { z } from "zod";

export const httpError = (status, message, details) =>
  Object.assign(new Error(message), { status, details });

// Wraps a controller so every module reports errors the same way
export const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        message: error.message,
        ...(error.details && { details: error.details }),
      });
    }
    if (error.code === "P2002") {
      return res.status(409).json({ message: "A record with this name or code already exists." });
    }
    if (error.code === "P2003") {
      return res.status(409).json({ message: "This record is still in use. Deactivate it instead." });
    }
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Record not found." });
    }
    return next(error);
  }
};

// "" must become null, otherwise z.coerce.number() turns it into 0
const emptyToNull = (v) => (typeof v === "string" && !v.trim() ? null : v);

export const nullable = (schema) => z.preprocess(emptyToNull, schema.nullable());

export const text = (label) => z.string().trim().min(1, `${label} is required`);

export const code = (label) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,20}$/, `${label} must be 2-20 characters: letters, numbers, - or _`);

// Money is whole paise. The upper limit is what a Postgres integer column can hold.
export const paise = (label) =>
  z
    .number(`${label} is required`)
    .int(`${label} must be in whole paise`)
    .min(1, `${label} must be more than 0`)
    .max(2_147_483_647, `${label} is too large`);

export const sortOrder = z.coerce.number().int().min(0);

export const statusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) }).strict();

export const idParamSchema = z.object({ id: text("Id") });

const blankToUndefined = (v) =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

export const listQueryShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.preprocess(blankToUndefined, z.string().optional()),
  status: z.preprocess(
    (v) => blankToUndefined(v)?.toUpperCase(),
    z.enum(["ACTIVE", "INACTIVE"]).optional(),
  ),
};

export const optionalQuery = (schema) => z.preprocess(blankToUndefined, schema.optional());

export const requireFields = (data) => Object.keys(data).length > 0;

export const paginate = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});
