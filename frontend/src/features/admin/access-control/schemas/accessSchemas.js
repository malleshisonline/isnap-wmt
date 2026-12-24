import { z } from "zod";

const description = z.string().trim().max(300, "Description must be at most 300 characters");
const slug = (field) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9-]{1,39}$/, `${field} must be 2-40 lowercase letters, numbers or dashes`);

export const roleSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name must be at most 60 characters"),
  description,
  accountType: z.enum(["MANAGER", "EMPLOYEE", "SELLER"], { message: "Choose an account type" }),
});

export const permissionSchema = z.object({
  module: slug("Module"),
  action: slug("Action"),
  label: z.string().trim().min(2, "Label must be at least 2 characters").max(100, "Label must be at most 100 characters"),
  description,
});

export const ACCOUNT_TYPES = [
  { value: "MANAGER", label: "Manager" },
  { value: "EMPLOYEE", label: "Employee" },
  { value: "SELLER", label: "Seller" },
];

export const SCOPES = [
  { value: "OWN", label: "Own" },
  { value: "DEPARTMENT", label: "Department" },
  { value: "ALL", label: "All" },
];

export const accountTypeLabel = (value) =>
  ACCOUNT_TYPES.find((t) => t.value === value)?.label ?? (value === "ADMIN" ? "Admin" : value);
