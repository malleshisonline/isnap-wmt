import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import { usePermissions } from "../../../auth/hooks/usePermissions";
import { useAssigneesQuery } from "../hooks/useLeads";
import {
  FOLLOW_UP_MODES,
  isNewContact,
  LEAD_CONTACT_OUTCOMES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  leadSchema,
} from "../schemas/leadSchema";
import { toastFormErrors } from "../../../../lib/toast";

const GRID = { 2: "md:grid-cols-2", 3: "md:grid-cols-2 xl:grid-cols-3" };

export default function LeadForm({
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
  serverError,
  readOnly = false,
  showStatus = false, // edit only
  currentAssignee, // { id, name }, edit only
  columns = 3,
}) {
  const { can, scopeOf } = usePermissions();
  const canAssign = can("leads.assign") && !readOnly;
  const assignees = useAssigneesQuery({ enabled: canAssign });
  const { register, watch, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(leadSchema),
    defaultValues,
  });
  const values = watch();
  const { source, status } = values;

  // The dropdown only moves a lead from New to Contacted. Won and Lost are set with the
  // checkbox that matches the contact outcome, and Won is final here.
  const savedStatus = defaultValues.status;
  const statusOptions = LEAD_STATUSES.filter(({ value }) =>
    value === status ||
    (value === "NEW" && savedStatus === "NEW") ||
    (value === "CONTACTED" && savedStatus !== "WON"));
  const closing = showStatus && status !== "NEW" && {
    INTERESTED: { id: "markAsWon", label: "Mark as Won", status: "WON" },
    NOT_INTERESTED: { id: "markAsLost", label: "Mark as Lost", status: "LOST" },
  }[values.contactOutcome];
  const recordsContact = showStatus && isNewContact(values);
  // A new lead has its first contact planned; later dates belong to "Follow-up required".
  const showSchedule =
    !showStatus ||
    status === "NEW" ||
    (status === "CONTACTED" && values.contactOutcome === "FOLLOW_UP_REQUIRED");

  // The saved owner may be missing from the list, e.g. when their account is suspended.
  const assigneeOptions = [...(assignees.data ?? [])];
  if (currentAssignee && !assigneeOptions.some((a) => a.id === currentAssignee.id)) {
    assigneeOptions.unshift(currentAssignee);
  }
  const noAssigneeLabel = showStatus || scopeOf("leads.create") === "ALL" ? "Unassigned" : "Assign to me";

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className={`grid min-w-0 gap-x-8 gap-y-5 ${GRID[columns]}`}>
        <FormField id="phone" label="Customer Mobile Number" required error={errors.phone}>
          <Input id="phone" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number" {...register("phone")} />
        </FormField>
        <FormField id="customerName" label="Customer Name" required error={errors.customerName}>
          <Input id="customerName" placeholder="Customer Name" {...register("customerName")} />
        </FormField>
        <FormField id="email" label="Email ID" required error={errors.email}>
          <Input id="email" type="email" placeholder="Email ID" {...register("email")} />
        </FormField>

        <FormField id="businessName" label="Business Name">
          <Input id="businessName" placeholder="Business Name" {...register("businessName")} />
        </FormField>
        <FormField id="businessType" label="Business Type">
          <Input id="businessType" placeholder="Business Type" {...register("businessType")} />
        </FormField>
        <FormField id="source" label="Lead Source">
          <Select id="source" {...register("source")}>
            <option value="">Select</option>
            {LEAD_SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </FormField>

        {source === "REFERRAL" && (
          <FormField id="referredBy" label="Referred By">
            <Input id="referredBy" placeholder="Referred By" {...register("referredBy")} />
          </FormField>
        )}
        <FormField id="assignedToId" label="Assigned To" error={errors.assignedToId}>
          {canAssign ? (
            // The key makes the select pick up the saved owner once the options have loaded.
            <Select key={assignees.isPending ? "loading" : "ready"} id="assignedToId" {...register("assignedToId")}>
              {!currentAssignee && <option value="">{assignees.isPending ? "Loading..." : noAssigneeLabel}</option>}
              {assigneeOptions.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </Select>
          ) : (
            <>
              <Input id="assignedToId" value={currentAssignee?.name ?? noAssigneeLabel} disabled readOnly />
              {!readOnly && (
                <p className="mt-1 text-xs text-muted">Your role needs the &quot;Assign leads&quot; permission to change this.</p>
              )}
            </>
          )}
          {assignees.isError && (
            <p role="alert" className="mt-1 text-xs text-red-600">Couldn&apos;t load team members.</p>
          )}
        </FormField>
        {showStatus && (
          <FormField id="status" label="Status" error={errors.status}>
            {/* value: ticking a box below adds the Won or Lost option, and the select must follow it. */}
            <Select id="status" {...register("status")} value={status}>
              {statusOptions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
            {status === "WON" && (
              <p className="mt-1 text-xs text-muted">Ready to convert to a seller.</p>
            )}
          </FormField>
        )}
        {showStatus && status === "CONTACTED" && (
          <FormField id="contactOutcome" label="Contact outcome" required error={errors.contactOutcome}>
            <Select id="contactOutcome" {...register("contactOutcome")}>
              <option value="">Select outcome</option>
              {LEAD_CONTACT_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </FormField>
        )}
        {closing && (
          <label htmlFor={closing.id} className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              id={closing.id}
              type="checkbox"
              checked={status === closing.status}
              disabled={savedStatus === "WON"}
              onChange={(e) =>
                setValue("status", e.target.checked ? closing.status : "CONTACTED", { shouldDirty: true })
              }
              className="size-4 accent-[#3fa535]"
            />
            {closing.label}
          </label>
        )}
        {showSchedule && (
          <FormField
            id="followUpDate"
            label={showStatus && status !== "NEW" ? "Next follow-up" : "Follow-up schedule"}
            required={recordsContact}
            error={errors.followUpDate ?? errors.followUpTime}
          >
            <div className="grid grid-cols-2 gap-2">
              <Input id="followUpDate" type="date" {...register("followUpDate")} />
              <Input type="time" aria-label="Follow-up time" {...register("followUpTime")} />
            </div>
          </FormField>
        )}
        {showSchedule && (
          <FormField id="nextMode" label="Next contact by" required={recordsContact} error={errors.nextMode}>
            <Select id="nextMode" {...register("nextMode")}>
              <option value="">Select</option>
              {FOLLOW_UP_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </Select>
          </FormField>
        )}
        {recordsContact && (
          <div className="grid gap-4 rounded-lg border border-line p-4 md:col-span-full">
            <p className="text-sm text-muted">This change is saved in the lead&apos;s follow-up history.</p>
            <FormField id="followUpMode" label="Contact method" required error={errors.followUpMode}>
              <Select id="followUpMode" {...register("followUpMode")}>
                <option value="">Select</option>
                {FOLLOW_UP_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </Select>
            </FormField>
            <FormField id="followUpNotes" label="Notes" required error={errors.followUpNotes}>
              <Textarea id="followUpNotes" maxLength={2000} placeholder="What was discussed?" {...register("followUpNotes")} />
            </FormField>
          </div>
        )}
        {showStatus && status === "LOST" && (
          <FormField id="lostReason" label="Reason for Lost" required error={errors.lostReason} className="md:col-span-full">
            <Textarea id="lostReason" placeholder="Explain why this lead was lost" maxLength={500} {...register("lostReason")} />
          </FormField>
        )}

        <FormField id="details" label="Lead Details" required error={errors.details} className="md:col-span-full">
          <Textarea id="details" placeholder="Lead Details" {...register("details")} />
        </FormField>
      </fieldset>

      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}

      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">
          {readOnly ? "Close" : "Cancel"}
        </button>
        {!readOnly && (
          <button type="submit" disabled={isSubmitting} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60">
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}