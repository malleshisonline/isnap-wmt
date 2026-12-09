
import { z } from "zod";

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .min(1, "Email is required")
        .email("Enter a valid email address"),

    password: z
        .string()
        .min(12, { message: "Password must be at least 12 characters long" })


})