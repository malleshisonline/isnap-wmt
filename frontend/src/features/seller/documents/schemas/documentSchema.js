import { z } from "zod";

export const bankAccountSchema = z.object({
  holderName: z.string().trim().min(2, "Enter the account holder's name.").max(120),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, "Account number must be 9 to 18 digits."),
  confirmAccountNumber: z.string().trim(),
  ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC."),
}).refine((v) => v.accountNumber === v.confirmAccountNumber, {
  path: ["confirmAccountNumber"],
  message: "The account numbers don't match.",
});

export const uploadedOn = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
