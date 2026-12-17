import {  z } from "zod";

const isEmail = (value) => z.email().safeParse(value).success;
const isMobile = (value) => /^[6-9]\d{9}$/.test(value);

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email.")
    .refine(
      (value) => !value || isEmail(value) || isMobile(value),
      "Enter a valid email or 10-digit mobile number."
    ),
  password: z.string().min(1, "Enter your password."),
});