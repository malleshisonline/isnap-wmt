import { z } from "zod";

// Keeps only what a dropdown needs; other fields in the response are dropped.
export const teamOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export const teamResponseSchema = z.object({
  teams: z.array(teamOptionSchema),
});