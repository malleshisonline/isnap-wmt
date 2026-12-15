import { z } from "zod";

export const stateSchema = z.object({
  name: z.string()
    .trim()
    .min(2, "State name must be at least 2 characters.")
    .max(100, "State name must be at most 100 characters."),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export const emptyState = { name: "", status: "ACTIVE" };

export const stateToPayload = (values) => ({
  name: values.name.trim().replace(/\s+/g, " "),
  status: values.status,
});

export const stateToFormValues = (state) => ({
  name: state.name ?? "",
  status: state.status ?? "ACTIVE",
});
