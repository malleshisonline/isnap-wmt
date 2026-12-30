import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import Drawer from "../../../../components/ui/Drawer";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import { toast, toastFormErrors } from "../../../../lib/toast";
import { errorMessage, useAddFollowUp, useFollowUpsQuery } from "../hooks/useLeads";
import { emptyFollowUp, followUpSchema, toFollowUpPayload } from "../schemas/followUpSchema";
import { FOLLOW_UP_MODES, LEAD_CONTACT_OUTCOMES } from "../schemas/leadSchema";

const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;
const formatDateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

function FollowUpForm({ lead }) {
  const { mutate, isPending, error } = useAddFollowUp();
  const { register, control, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(followUpSchema),
    defaultValues: emptyFollowUp,
  });
  const outcome = useWatch({ control, name: "outcome" });

  const save = (values) =>
    mutate(
      { id: lead.id, payload: toFollowUpPayload(values) },
      {
        onSuccess: () => {
          reset(emptyFollowUp);
          toast.success(`Follow-up saved for ${lead.customerName}.`);
        },
      },
    );

  return (
    <form noValidate onSubmit={handleSubmit(save, toastFormErrors)} className="space-y-4 rounded-lg border border-line p-4">
      <h3 className="text-sm font-semibold text-ink">Log a follow-up</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id="mode" label="Contact method" required error={errors.mode}>
          <Select id="mode" {...register("mode")}>
            <option value="">Select</option>
            {FOLLOW_UP_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </Select>
        </FormField>
        <FormField id="outcome" label="Contact outcome" required error={errors.outcome}>
          <Select id="outcome" {...register("outcome")}>
            <option value="">Select outcome</option>
            {LEAD_CONTACT_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        {outcome === "FOLLOW_UP_REQUIRED" && (
          <>
            <FormField id="nextFollowUpAt" label="Next follow-up" required error={errors.nextFollowUpAt}>
              <Input id="nextFollowUpAt" type="datetime-local" {...register("nextFollowUpAt")} />
            </FormField>
            <FormField id="nextMode" label="Next contact by" required error={errors.nextMode}>
              <Select id="nextMode" {...register("nextMode")}>
                <option value="">Select</option>
                {FOLLOW_UP_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </Select>
            </FormField>
          </>
        )}
        <FormField id="notes" label="Notes" required error={errors.notes} className="md:col-span-full">
          <Textarea id="notes" maxLength={2000} placeholder="What was discussed?" {...register("notes")} />
        </FormField>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error)}</p>}
      <div className="flex justify-end">
        <button type="submit" disabled={isPending} className="h-11 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60">
          {isPending ? "Saving..." : "Save follow-up"}
        </button>
      </div>
    </form>
  );
}

export default function FollowUpDrawer({ lead, canLog, onClose }) {
  const { data: followUps = [], isPending, isError, error } = useFollowUpsQuery(lead.id);

  return (
    <Drawer title="Follow-ups" onClose={onClose}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-ink">{lead.customerName}</p>
            <p className="mt-1 text-sm text-muted">{lead.phone} · {lead.email}</p>
          </div>
          {/* Opens the user's own mail app. WMT doesn't send the email; the user logs it below. */}
          <a href={`mailto:${lead.email}`} className="inline-flex h-10 items-center gap-2 rounded-md border border-[#3fa535] px-4 text-sm text-[#268b1a] hover:bg-green-50">
            <Mail size={16} /> Email
          </a>
        </div>

        {canLog && (lead.status === "WON"
          ? <p className="text-sm text-muted">This lead is Won, so no more follow-ups can be logged.</p>
          : <FollowUpForm lead={lead} />)}

        <section>
          <h3 className="text-sm font-semibold text-ink">History{!isPending && !isError && ` (${followUps.length})`}</h3>
          {isPending && <div className="mt-3 h-16 animate-pulse rounded-lg bg-field" />}
          {isError && <p role="alert" className="mt-3 text-sm text-red-600">{errorMessage(error, "Couldn't load follow-ups.")}</p>}
          {!isPending && !isError && followUps.length === 0 && (
            <p className="mt-3 text-sm text-muted">No follow-ups logged yet.</p>
          )}
          <ol className="mt-3 space-y-3">
            {followUps.map((f) => (
              <li key={f.id} className="rounded-lg border border-line p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-semibold text-ink">
                    {labelOf(FOLLOW_UP_MODES, f.mode)} · {labelOf(LEAD_CONTACT_OUTCOMES, f.outcome)}
                  </p>
                  <p className="text-xs text-muted">{formatDateTime(f.createdAt)} · {f.createdBy.name}</p>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-muted">{f.notes}</p>
                {f.nextFollowUpAt && (
                  <p className="mt-2 text-xs text-ink">Next follow-up: {formatDateTime(f.nextFollowUpAt)}{f.nextMode && ` · ${labelOf(FOLLOW_UP_MODES, f.nextMode)}`}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Drawer>
  );
}
