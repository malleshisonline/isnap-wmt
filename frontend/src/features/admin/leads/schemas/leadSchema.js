import { z } from "zod";

export const LEAD_STATUSES = [
  { value: "NEW", label: "New", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  { value: "CONTACTED", label: "Contacted", className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  { value: "WON", label: "Won", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  { value: "LOST", label: "Lost", className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
];

export const LEAD_CONTACT_OUTCOMES = [
  { value: "INTERESTED", label: "Interested" },
  { value: "NOT_INTERESTED", label: "Not interested" },
  { value: "FOLLOW_UP_REQUIRED", label: "Follow-up required" },
];

// Keep these values in sync with the backend LeadSource enum.
export const LEAD_SOURCES = [
  { value: "WEBSITE", label: "Website" },
  { value: "REFERRAL", label: "Referral" },
  { value: "SOCIAL_MEDIA", label: "Social Media" },
  { value: "COLD_CALL", label: "Cold Call" },
  { value: "EVENT", label: "Event" },
  { value: "OTHER", label: "Other" },
];

export const leadSchema = z.object({
  customerName: z.string().trim().min(2, "Enter the customer name (at least 2 characters).").max(100, "Use 100 characters or fewer for the customer name."),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."),
  email: z.email("Enter a valid email address."),
  businessName: z.string().trim(),
  businessType: z.string().trim(),
  source: z.string(),
  referredBy: z.string().trim(),
  followUpDate: z.string(),
  followUpTime: z.string(),
  status: z.enum(LEAD_STATUSES.map((s) => s.value)).optional(),
  contactOutcome: z.enum(["", ...LEAD_CONTACT_OUTCOMES.map((s) => s.value)]).nullable().optional(),
  lostReason: z.string().trim().max(500, "Use 500 characters or fewer.").optional(),
  details: z.string().trim().min(1, "Enter the lead details."),
}).superRefine((values, context) => {
  if (values.status === "CONTACTED" && !values.contactOutcome) {
    context.addIssue({
      code: "custom",
      path: ["contactOutcome"],
      message: "Select a contact outcome.",
    });
  }
  if (
    values.status === "CONTACTED" &&
    values.contactOutcome === "FOLLOW_UP_REQUIRED" &&
    (!values.followUpDate || !values.followUpTime)
  ) {
    context.addIssue({
      code: "custom",
      path: ["followUpDate"],
      message: "Schedule a follow-up date and time.",
    });
  }
  if (values.status === "WON" && values.contactOutcome !== "INTERESTED") {
    context.addIssue({
      code: "custom",
      path: ["contactOutcome"],
      message: "Only interested leads can be marked as won.",
    });
  }
  if (values.status === "LOST" && !values.lostReason) {
    context.addIssue({
      code: "custom",
      path: ["lostReason"],
      message: "Enter a reason for marking this lead as lost.",
    });
  }
  if (
    values.status === "LOST" &&
    values.contactOutcome &&
    values.contactOutcome !== "NOT_INTERESTED"
  ) {
    context.addIssue({
      code: "custom",
      path: ["contactOutcome"],
      message: "Only not-interested leads can be marked as lost.",
    });
  }
});

const statusLabel = (value) => LEAD_STATUSES.find((s) => s.value === value)?.label ?? value;

// Says where the lead is now, because it may disappear from a list filtered by status
export const leadSavedMessage = (previous, saved) =>
  previous.status === saved.status
    ? `Lead for ${saved.customerName} updated. It is still in ${statusLabel(saved.status)}.`
    : `Lead for ${saved.customerName} moved from ${statusLabel(previous.status)} to ${statusLabel(saved.status)}.`;

export const emptyLead = {
  customerName: "", phone: "", email: "", businessName: "", businessType: "",
  source: "", referredBy: "", followUpDate: "", followUpTime: "",
  status: "NEW", lostReason: "", details: "",
};

// Form values -> API body. Status and contact outcome are only sent when editing.
export const toPayload = (v, { includeStatus = false } = {}) => ({
  customerName: v.customerName,
  phone: `+91${v.phone}`,
  email: v.email,
  businessName: v.businessName || null,
  businessType: v.businessType || null,
  ...(v.source ? { source: v.source } : {}), // left out, the API keeps the current source
  referredBy: v.source === "REFERRAL" ? v.referredBy || null : null,
  details: v.details,
  followUpAt: v.followUpDate
    ? new Date(`${v.followUpDate}T${v.followUpTime || "00:00"}`).toISOString()
    : null,
  ...(includeStatus && v.status ? { status: v.status } : {}),
  ...(includeStatus ? { contactOutcome: v.contactOutcome || null } : {}),
  ...(includeStatus && v.status === "LOST" ? { lostReason: v.lostReason?.trim() } : {}),
});

// API lead -> form values
export const toFormValues = (lead) => {
  const d = lead.followUpAt ? new Date(lead.followUpAt) : null;
  const p = (n) => String(n).padStart(2, "0");
  return {
    customerName: lead.customerName ?? "",
    phone: (lead.phone ?? "").replace(/^\+91/, ""),
    email: lead.email ?? "",
    businessName: lead.businessName ?? "",
    businessType: lead.businessType ?? "",
    source: lead.source ?? "",
    referredBy: lead.referredBy ?? "",
    followUpDate: d ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` : "",
    followUpTime: d ? `${p(d.getHours())}:${p(d.getMinutes())}` : "",
    status: lead.status ?? "NEW",
    contactOutcome: lead.contactOutcome ?? null,
    lostReason: lead.lostReason ?? "",
    details: lead.details ?? "",
  };
};