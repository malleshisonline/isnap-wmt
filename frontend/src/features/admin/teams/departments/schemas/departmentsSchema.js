
import { z } from "zod";

export const departmentSchema = z.object({
  name: z.string()
    .trim()
    .min(1, "Enter The Department Name.")
    .max(100, "Use 100 characters or fewer."),

  description: z.string()
    .trim()
    .max(500, "Use 500 characters or fewer."),

  managerId: z.string().trim(),

  employeeIds: z.array(z.string()),
});

export const emptyDepartment = {
  name: "",
  description: "",
  managerId: "",
  employeeIds: [],
};

// API response to form values
export const toFormValues = (department) => ({
  name: department.name ?? "",
  description: department.description ?? "",
  managerId: department.managerId ?? department.manager?.id ?? department.teamManagerId ?? "",
  employeeIds: department.employeeIds ?? department.employees?.map((employee) => employee.id) ?? [],
});

// Form values to API payload
export const toPayload = (v) => ({
  name: v.name.trim(),
  description: v.description.trim() || null,
  managerId: v.managerId || undefined,
  employeeIds: v.employeeIds ?? [],
});

export const toUpdatePayload = (v) => ({
  name: v.name.trim(),
  description: v.description.trim() || null,
  managerId: v.managerId || null,
});
