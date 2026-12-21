import { z } from "zod";

const optionalNonNegativeNumber = z.string().trim().refine(
  (value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0),
  "Enter a valid amount of 0 or more.",
);

const optionalPositiveInteger = z.string().trim().refine(
  (value) => value === "" || (/^\d+$/.test(value) && Number(value) > 0),
  "Enter a whole number greater than 0.",
);

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Enter the service name."),
  serviceCode: z.string().trim().min(2, "Service code must be at least 2 characters.")
    .max(20, "Service code must be at most 20 characters.")
    .regex(/^[a-zA-Z0-9_-]+$/, "Use only letters, numbers, hyphens, or underscores."),
  departmentId: z.string().min(1, "Select a department."),
  description: z.string().trim(),
  defaultCost: optionalNonNegativeNumber,
  defaultDuration: z.string().trim(),
  defaultDays: optionalPositiveInteger,
});

export const emptyService = {
  name: "",
  serviceCode: "",
  departmentId: "",
  description: "",
  defaultCost: "",
  defaultDuration: "",
  defaultDays: "",
};

export const serviceToPayload = (values) => ({
  name: values.name.trim(),
  serviceCode: values.serviceCode.trim().toUpperCase(),
  departmentId: values.teamId,
  description: values.description.trim() || null,
  defaultCost: values.defaultCost.trim() === "" ? null : Number(values.defaultCost),
  defaultDuration: values.defaultDuration.trim() || null,
  defaultDays: values.defaultDays.trim() === "" ? null : Number(values.defaultDays),
});

export const serviceToFormValues = (service) => ({
  name: service.name ?? "",
  serviceCode: service.serviceCode ?? "",
  teamId: service.departmentId ?? service.department?.id ?? service.teamId ?? service.team?.id ?? "",
  description: service.description ?? "",
  defaultCost: service.defaultCost == null ? "" : String(service.defaultCost),
  defaultDuration: service.defaultDuration ?? "",
  defaultDays: service.defaultDays == null ? "" : String(service.defaultDays),
});
