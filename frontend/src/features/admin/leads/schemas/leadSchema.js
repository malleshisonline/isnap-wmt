import { z } from "zod";

export const LEAD_STATUSES = [
  { value: "NEW", label: "New", className: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  { value: "CONTACTED", label: "Contacted", className: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300" },
  { value: "FOLLOW_UP", label: "Follow Up", className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  { value: "WON", label: "Won", className: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" },
  { value: "LOST", label: "Lost", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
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
  details: z.string().trim().min(1, "Enter the lead details."),
});

export const emptyLead = {
  customerName: "", phone: "", email: "", businessName: "", businessType: "",
  source: "", referredBy: "", followUpDate: "", followUpTime: "", teamId: "",
  status: "NEW", details: "",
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
    details: lead.details ?? "",
  };
};