import { z } from "zod";
import { DOCUMENT_TYPES } from "./documents.config.js";

export const documentTypeSchema = z.object({ type: z.enum(DOCUMENT_TYPES) });

export const bankAccountSchema = z.object({
  holderName: z.string().trim().min(2, "Enter the account holder's name").max(120),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, "Account number must be 9 to 18 digits"),
  ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC"),
});
