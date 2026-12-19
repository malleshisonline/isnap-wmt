import { z } from "zod";

export const LEAD_STATUSES = [
  { value: "NEW", label: "New", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  { value: "CONTACTED", label: "Contacted", className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  { value: "FOLLOW_UP", label: "Follow Up", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  { value: "WON", label: "Won", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  { value: "LOST", label: "Lost", className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
];

// Confirm these match your backend's lead source values.
export const LEAD_SOURCES = [
  { value: "WEBSITE", label: "Website" },
  { value: "REFERRAL", label: "Referral" },
  { value: "SOCIAL_MEDIA", label: "Social Media" },
  { value: "COLD_CALL", label: "Cold Call" },
  { value: "WALK_IN", label: "Walk-in" },
  { value: "OTHER", label: "Other" },
];

export const leadSchema = z.object({
  customerName: z.string().trim().min(1, "Enter the customer name."),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."),
  email: z.union([z.literal(""), z.email("Enter a valid email address.")]),
  businessName: z.string().trim(),
  businessType: z.string().trim(),
  source: z.string(),
  referredBy: z.string().trim(),
  followUpDate: z.string(),
  followUpTime: z.string(),
  teamId: z.string().min(1, "Select a team."),
  status: z.enum(LEAD_STATUSES.map((s) => s.value)).optional(),
  lostReason: z.string().trim().max(500, "Use 500 characters or fewer.").optional(),
  details: z.string().trim().min(1, "Enter the lead details."),
}).superRefine((values, context) => {
  if (values.status === "LOST" && !values.lostReason) {
    context.addIssue({
      code: "custom",
      path: ["lostReason"],
      message: "Enter a reason for marking this lead as lost.",
    });
  }
});

export const emptyLead = {
  customerName: "", phone: "", email: "", businessName: "", businessType: "",
  source: "", referredBy: "", followUpDate: "", followUpTime: "", teamId: "",
  status: "NEW", lostReason: "", details: "",
};

// Form values -> API body. Status is only sent when editing, and never for WON leads.
export const toPayload = (v, { includeStatus = false } = {}) => ({
  customerName: v.customerName,
  phone: `+91${v.phone}`,
  email: v.email || null,
  businessName: v.businessName || null,
  businessType: v.businessType || null,
  source: v.source || null,
  referredBy: v.source === "REFERRAL" ? v.referredBy || null : null,
  details: v.details,
  departmentId: v.teamId,
  followUpAt: v.followUpDate
    ? new Date(`${v.followUpDate}T${v.followUpTime || "00:00"}`).toISOString()
    : null,
  ...(includeStatus && v.status && v.status !== "WON" ? { status: v.status } : {}),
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
    teamId: lead.departmentId ?? lead.department?.id ?? lead.teamId ?? lead.team?.id ?? "",
    status: lead.status ?? "NEW",
    lostReason: lead.lostReason ?? "",
    details: lead.details ?? "",
  };
};