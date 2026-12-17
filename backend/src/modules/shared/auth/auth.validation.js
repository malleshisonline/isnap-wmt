import { z } from "zod";

const LOGIN_MSG = "Email and password are required.";
const EMAIL_MSG = "Please provide a valid email address.";
const RESET_MSG =
  "Provide a valid reset token and a password between 8 and 128 characters.";

export const loginSchema = z.object({
  email: z.string({ error: LOGIN_MSG }).trim().toLowerCase().min(1, LOGIN_MSG),
  password: z.string({ error: LOGIN_MSG }).min(1, LOGIN_MSG),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string({ error: EMAIL_MSG })
    .trim()
    .toLowerCase()
    .max(254, EMAIL_MSG)
    .pipe(z.email(EMAIL_MSG)),
});

export const resetPasswordSchema = z.object({
  token: z.string({ error: RESET_MSG }).regex(/^[a-f0-9]{64}$/i, RESET_MSG),
  newPassword: z
    .string({ error: RESET_MSG })
    .min(8, RESET_MSG)
    .max(128, RESET_MSG),
});

// Replaces req.body with the validated data.
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    return res.status(400).json({ message: result.error.issues[0].message });
  }

  req.body = result.data;
  next();
};