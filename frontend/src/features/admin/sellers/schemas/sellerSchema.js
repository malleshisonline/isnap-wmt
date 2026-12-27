import { z } from "zod";
import { LOGO_FIELD } from "../api/sellersApi";

export const SELLER_STATUSES = [
  { value: "INVITED", label: "Invited", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  { value: "ACTIVE", label: "Active", className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
  { value: "SUSPENDED", label: "Suspended", className: "bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300" },
];

export const LOGO_MAX_MB = 2;

const required = (label) => z.string().trim().min(1, `Enter the ${label}.`);
const mobile = z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number.");
const gst = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GST number.");
const optionalAmount = z.preprocess(
  (value) => value === "" || value == null ? undefined : value,
  z.coerce.number().nonnegative("Enter an amount of 0 or more.").max(9999999999).optional(),
);

const serviceRow = z.object({
  serviceId: z.string().min(1, "Select a service."),
  cost: z.preprocess(
    (value) => value === "" || value == null ? null : value,
    z.coerce.number().nonnegative("Cost can't be negative.").nullable(),
  ),
  quotePending: z.boolean(),
  duration: z.string().trim(),
  noOfDays: z.preprocess(
    (value) => value === "" || value == null ? null : value,
    z.coerce.number().int().positive("Use 1 or more.").nullable(),
  ),
}).refine((row) => row.quotePending || row.cost != null, {
  message: "Enter the final price or mark this service as quote pending.",
  path: ["cost"],
});

export const sellerFormSchema = z.object({
  leadId: z.string(),
  businessName: required("business name"),
  sellerName: required("seller name"),
  mobileNumber: mobile,
  spocName: required("SPOC name"),
  spocMobileNumber: mobile,
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  state: required("state"),
  city: required("city"),
  gstNumber: gst,
  referredBy: z.string().trim(),
  address: z.string().trim(),
  combinedMonthlySales: optionalAmount,
  services: z
    .array(serviceRow)
    .refine((rows) => new Set(rows.map((r) => r.serviceId)).size === rows.length, {
      message: "Each service can be added only once.",
    }),
});

export const sellerCreateSchema = z.object({
  leadId: required("lead"),
  sellerName: required("seller name"),
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  mobileNumber: mobile,
  managerId: required("Sales Manager"),
  combinedMonthlySales: optionalAmount,
});

// Email and lead can't change after creation.
export const sellerEditSchema = sellerFormSchema.omit({ email: true, leadId: true });

export const emptySeller = {
  leadId: "", sellerName: "", email: "", mobileNumber: "", managerId: "", combinedMonthlySales: "",
};

export const emptyServiceRow = { serviceId: "", cost: "", quotePending: false, duration: "", noOfDays: "" };

// Seller from the API -> edit form values
export const toFormValues = (seller) => {
  const p = seller.sellerProfile ?? {};
  return {
    businessName: p.businessName ?? "",
    sellerName: p.sellerName ?? "",
    mobileNumber: p.mobileNumber ?? "",
    spocName: p.spocName ?? "",
    spocMobileNumber: p.spocMobileNumber ?? "",
    state: p.state ?? "",
    city: p.city ?? "",
    gstNumber: p.gstNumber ?? "",
    referredBy: p.referredBy ?? "",
    address: p.address ?? "",
    combinedMonthlySales: p.combinedMonthlySales == null ? "" : String(Number(p.combinedMonthlySales) / 100),
    services: (p.services ?? []).map((s) => ({
      serviceId: s.serviceId ?? s.service?.id ?? "",
      cost: s.cost == null ? "" : String(Number(s.cost) / 100),
      quotePending: Boolean(s.quotePending),
      duration: s.duration ?? "",
      noOfDays: String(s.noOfDays ?? ""),
    })),
  };
};

// The API takes multipart form data. Empty optional fields are left out.
export const toFormData = (v, { logo, isCreate, isAdmin = false }) => {
  const fd = new FormData();
  const set = (key, value) => value !== "" && value != null && fd.append(key, value);

  ["businessName", "sellerName", "mobileNumber", "spocName", "spocMobileNumber",
   "state", "city", "gstNumber", "referredBy", "address"].forEach((k) => set(k, v[k]));
  if (isAdmin) set("combinedMonthlySales", v.combinedMonthlySales);

  if (isCreate) {
    set("email", v.email);
    set("leadId", v.leadId);
  }

  fd.append(
    "services",
    JSON.stringify(
      v.services.map(({ serviceId, cost, quotePending, duration, noOfDays }) => ({
        serviceId,
        cost: cost == null ? null : Number(cost),
        quotePending,
        duration: duration || null,
        noOfDays: noOfDays == null ? null : Number(noOfDays),
      }))
    )
  );
  if (logo) fd.append(LOGO_FIELD, logo);
  return fd;
};