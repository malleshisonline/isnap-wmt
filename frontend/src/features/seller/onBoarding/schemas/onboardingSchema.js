import { z } from "zod";

export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,200}$/);

export const verifyResponseSchema = z.object({
  accessToken: z.string().min(1),
});
