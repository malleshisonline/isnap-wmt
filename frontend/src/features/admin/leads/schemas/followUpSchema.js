import { z } from "zod";
import { FOLLOW_UP_MODES, LEAD_CONTACT_OUTCOMES } from "./leadSchema";

export const followUpSchema = z.object({
  mode: z.enum(FOLLOW_UP_MODES.map((m) => m.value), "Select how you contacted the lead."),
  outcome: z.enum(LEAD_CONTACT_OUTCOMES.map((o) => o.value), "Select a contact outcome."),
  notes: z.string().trim().min(1, "Enter what was discussed.").max(2000, "Use 2000 characters or fewer."),
  nextFollowUpAt: z.string(),
  nextMode: z.string(),
}).superRefine((values, context) => {
  if (values.outcome !== "FOLLOW_UP_REQUIRED") return;
  if (!values.nextFollowUpAt || new Date(values.nextFollowUpAt) <= new Date()) {
    context.addIssue({ code: "custom", path: ["nextFollowUpAt"], message: "Choose a future date and time." });
  }
  if (!values.nextMode) {
    context.addIssue({ code: "custom", path: ["nextMode"], message: "Select how you will contact the lead next." });
  }
});

export const emptyFollowUp = { mode: "", outcome: "", notes: "", nextFollowUpAt: "", nextMode: "" };

export const toFollowUpPayload = (v) => ({
  mode: v.mode,
  outcome: v.outcome,
  notes: v.notes,
  ...(v.outcome === "FOLLOW_UP_REQUIRED"
    ? { nextFollowUpAt: new Date(v.nextFollowUpAt).toISOString(), nextMode: v.nextMode }
    : {}),
});
