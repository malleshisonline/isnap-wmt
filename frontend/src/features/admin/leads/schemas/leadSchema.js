import { z } from "zod";

// `color` is used for charts and icons. The four were checked for contrast and colour-blind
// safety on the light and dark surfaces, so change them together.
export const LEAD_STATUSES = [
  { value: "NEW", label: "New", color: "#2f9e2a", className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" },
  { value: "CONTACTED", label: "Contacted", color: "#2f7fe0", className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" },
  { value: "WON", label: "Won", color: "#d97f06", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  { value: "LOST", label: "Lost", color: "#d6336c", className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
];

export const LEAD_CONTACT_OUTCOMES = [
  { value: "INTERESTED", label: "Interested" },
  { value: "NOT_INTERESTED", label: "Not interested" },
  { value: "FOLLOW_UP_REQUIRED", label: "Follow-up required" },
];

// Keep these values in sync with the backend FollowUpMode enum.
export const FOLLOW_UP_MODES = [
  { value: "CALL", label: "Call" },
  { value: "MESSAGE", label: "Message" },
  { value: "EMAIL", label: "Email" },
  { value: "MEETING", label: "Meeting" },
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
  nextMode: z.string(), // how the next contact is planned
  assignedToId: z.string(),
  status: z.enum(LEAD_STATUSES.map((s) => s.value)).optional(),
  contactOutcome: z.enum(["", ...LEAD_CONTACT_OUTCOMES.map((s) => s.value)]).nullable().optional(),
  followUpMode: z.string(),
  followUpNotes: z.string().trim().max(2000, "Use 2000 characters or fewer."),
  lostReason: z.string().trim().max(500, "Use 500 characters or fewer.").optional(),
  details: z.string().trim().min(1, "Enter the lead details."),
  previous: z.any().optional(), // edit only: the lead before the edit, to tell whether a new contact is being recorded
}).superRefine((values, context) => {
  const issue = (field, message) => context.addIssue({ code: "custom", path: [field], message });

  if (values.status === "CONTACTED" && !values.contactOutcome) {
    issue("contactOutcome", "Select a contact outcome.");
  }
  if (values.status === "LOST" && !values.lostReason) {
    issue("lostReason", "Enter a reason for marking this lead as lost.");
  }
  if (!isNewContact(values)) return;
  if (!values.followUpMode) issue("followUpMode", "Select how you contacted the lead.");
  if (!values.followUpNotes) issue("followUpNotes", "Enter what was discussed.");
  if (outcomeOf(values) === "FOLLOW_UP_REQUIRED") {
    const next = scheduleOf(values);
    if (!values.followUpTime || !next || new Date(next) <= new Date()) {
      issue("followUpDate", "Choose a future follow-up date and time.");
    }
    if (!values.nextMode) issue("nextMode", "Select how you will contact the lead next.");
  }
});

// Won and Lost each allow only one outcome, so the user doesn't have to pick it.
const outcomeOf = ({ status, contactOutcome }) =>
  ({ WON: "INTERESTED", LOST: "NOT_INTERESTED" })[status] ?? (contactOutcome || null);

const scheduleOf = (v) =>
  v.followUpDate ? new Date(`${v.followUpDate}T${v.followUpTime || "00:00"}`).toISOString() : null;

// True when saving the edit form records a contact. The API keeps every contact as a
// separate history row, so the form then also asks how the lead was contacted.
export const isNewContact = (values) => {
  const { previous, status } = values;
  if (!previous || status === "NEW" || previous.status === "WON") return false;
  if (status !== "CONTACTED" && status === previous.status) return false;
  const outcome = outcomeOf(values);
  return (
    outcome !== previous.contactOutcome ||
    (status === "WON" && previous.followUpCount === 0) ||
    (outcome === "FOLLOW_UP_REQUIRED" &&
      (values.followUpDate !== previous.followUpDate ||
        values.followUpTime !== previous.followUpTime ||
        values.nextMode !== previous.nextMode))
  );
};

const statusLabel = (value) => LEAD_STATUSES.find((s) => s.value === value)?.label ?? value;

// Says where the lead is now, because it may disappear from a list filtered by status
export const leadSavedMessage = (previous, saved) =>
  previous.status === saved.status
    ? `Lead for ${saved.customerName} updated. It is still in ${statusLabel(saved.status)}.`
    : `Lead for ${saved.customerName} moved from ${statusLabel(previous.status)} to ${statusLabel(saved.status)}.`;

export const emptyLead = {
  customerName: "", phone: "", email: "", businessName: "", businessType: "",
  source: "", referredBy: "", followUpDate: "", followUpTime: "", nextMode: "", assignedToId: "",
  status: "NEW", followUpMode: "", followUpNotes: "", lostReason: "", details: "",
};

// Form values -> API body. Without values.previous (a new lead) no status is sent.
export const toPayload = (v) => {
  const { previous } = v;
  return {
    customerName: v.customerName,
    phone: `+91${v.phone}`,
    email: v.email,
    businessName: v.businessName || null,
    businessType: v.businessType || null,
    ...(v.source ? { source: v.source } : {}), // left out, the API keeps the current source
    referredBy: v.source === "REFERRAL" ? v.referredBy || null : null,
    details: v.details,
    // Only sent when chosen or changed: the API requires the "Assign leads" permission for it.
    ...(v.assignedToId && v.assignedToId !== previous?.assignedToId ? { assignedToId: v.assignedToId } : {}),
    // Once a lead is contacted, the next date belongs to a follow-up.
    ...(!previous || v.status === "NEW" ? { followUpAt: scheduleOf(v), followUpMode: (v.followUpDate && v.nextMode) || null } : {}),
    ...(previous && v.status ? { status: v.status } : {}),
    ...(previous && v.status === "LOST" ? { lostReason: v.lostReason?.trim() } : {}),
    ...(isNewContact(v)
      ? {
          followUp: {
            mode: v.followUpMode,
            outcome: outcomeOf(v),
            notes: v.followUpNotes,
            ...(outcomeOf(v) === "FOLLOW_UP_REQUIRED"
              ? { nextFollowUpAt: scheduleOf(v), nextMode: v.nextMode }
              : {}),
          },
        }
      : {}),
  };
};

// API lead -> form values
export const toFormValues = (lead) => {
  const d = lead.followUpAt ? new Date(lead.followUpAt) : null;
  const p = (n) => String(n).padStart(2, "0");
  const followUpDate = d ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` : "";
  const followUpTime = d ? `${p(d.getHours())}:${p(d.getMinutes())}` : "";
  return {
    previous: {
      status: lead.status,
      contactOutcome: lead.contactOutcome ?? null,
      followUpCount: lead._count?.followUps ?? 0,
      assignedToId: lead.assignedToId ?? "",
      followUpDate,
      followUpTime,
      nextMode: lead.followUpMode ?? "",
    },
    customerName: lead.customerName ?? "",
    phone: (lead.phone ?? "").replace(/^\+91/, ""),
    email: lead.email ?? "",
    businessName: lead.businessName ?? "",
    businessType: lead.businessType ?? "",
    source: lead.source ?? "",
    referredBy: lead.referredBy ?? "",
    followUpDate,
    followUpTime,
    nextMode: lead.followUpMode ?? "",
    assignedToId: lead.assignedToId ?? "",
    followUpMode: "",
    followUpNotes: "",
    status: lead.status ?? "NEW",
    contactOutcome: lead.contactOutcome ?? "",
    lostReason: lead.lostReason ?? "",
    details: lead.details ?? "",
  };
};