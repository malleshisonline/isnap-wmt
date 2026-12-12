import { z } from "zod";

export const LEAD_STATUSES = [
  { value: "NEW", label: "New", className: "text-green-600" },
  { value: "CONTACTED", label: "Contacted", className: "text-orange-500" },
  { value: "CLOSED", label: "Closed", className: "text-red-500" },
];
export const BUSINESS_TYPES = ["Person", "Business"];

export const leadSchema = z.object({
  customerName: z.string().trim().min(1, "Enter the customer name."),
  customerMobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."),
  businessType: z.string(),
  email: z.union([z.literal(""), z.email("Enter a valid email address.")]),
  leadSource: z.string().trim(),
  followUpDate: z.string(),
  followUpTime: z.string(),
  teamId: z.string().min(1, "Select a team."),
  status: z.enum(["NEW", "CONTACTED", "CLOSED"]),
  leadDetails: z.string().trim().min(1, "Enter the lead details."),
});

export const emptyLead = {
  customerName: "", customerMobile: "", businessType: "", email: "", leadSource: "",
  followUpDate: "", followUpTime: "", teamId: "", status: "NEW", leadDetails: "",
};

// Form values -> API body
export const toPayload = (v) => ({
  customerName: v.customerName,
  customerMobile: v.customerMobile,
  businessType: v.businessType || null,
  email: v.email || null,
  leadSource: v.leadSource || null,
  followUpAt: v.followUpDate
    ? new Date(`${v.followUpDate}T${v.followUpTime || "00:00"}`).toISOString()
    : null,
  teamId: v.teamId,
  status: v.status,
  leadDetails: v.leadDetails,
});

// API lead -> form values
export const toFormValues = (lead) => {
  const d = lead.followUpAt ? new Date(lead.followUpAt) : null;
  const p = (n) => String(n).padStart(2, "0");
  return {
    customerName: lead.customerName ?? "",
    customerMobile: lead.customerMobile ?? "",
    businessType: lead.businessType ?? "",
    email: lead.email ?? "",
    leadSource: lead.leadSource ?? "",
    followUpDate: d ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` : "",
    followUpTime: d ? `${p(d.getHours())}:${p(d.getMinutes())}` : "",
    teamId: lead.teamId ?? lead.team?.id ?? "",
    status: lead.status ?? "NEW",
    leadDetails: lead.leadDetails ?? "",
  };
};