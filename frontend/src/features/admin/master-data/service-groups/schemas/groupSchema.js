import { z } from "zod";

export const groupSchema = z.object({
  name: z.string().trim().min(1, "Enter a group name."),
  description: z.string().trim(),
  sortOrder: z.coerce.number("Enter a whole number.").int("Enter a whole number.").min(0, "Enter a number from 0 to 10.").max(10, "Enter a number from 0 to 10."),
});
