import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import {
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
  columns = 3,
}) {
  const { register, watch, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(leadSchema),
    defaultValues,
  });
  const source = watch("source");
  const status = watch("status");
  const contactOutcome = watch("contactOutcome");

  const isWon = defaultValues.status === "WON" && status === "WON";
  const initialStatus = defaultValues.status ?? "NEW";
  const statusOptions = LEAD_STATUSES.filter(({ value }) => {
    if (value === status) return true;
    if (initialStatus === "WON") return false;
    if (initialStatus === "LOST") return value === "CONTACTED" && status === "CONTACTED";
    if (value === "NEW") return initialStatus === "NEW" && status === "NEW";
    if (value === "CONTACTED") return true;
    return false;
  });
  const canMarkAsLost =
    showStatus &&
    contactOutcome === "NOT_INTERESTED" &&
    (status === "CONTACTED" || status === "LOST");
  const canMarkAsWon =
    showStatus &&
    contactOutcome === "INTERESTED" &&
    (status === "CONTACTED" || status === "WON");
  const showFollowUpSchedule =
    !showStatus ||
    (status === "CONTACTED" && contactOutcome === "FOLLOW_UP_REQUIRED");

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
        {showFollowUpSchedule && (
          <FormField
            id="followUpDate"
            label="Follow-up schedule"
            required={showStatus}
            error={errors.followUpDate ?? errors.followUpTime}
          >
            <div className="grid grid-cols-2 gap-2">
              <Input id="followUpDate" type="date" {...register("followUpDate")} />
              <Input type="time" aria-label="Follow-up time" {...register("followUpTime")} />
            </div>
          </FormField>
        )}
        {showStatus && (
          <FormField id="status" label="Status" error={errors.status}>
            <Select
              id="status"
              disabled={isWon}
              {...register("status")}
              value={status}
            >
              {statusOptions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
            {status === "WON" && (
              <p className="mt-1 text-xs text-muted">Ready to convert to a seller.</p>
            )}
          </FormField>
        )}
        {showStatus && status === "CONTACTED" && (
          <FormField
            id="contactOutcome"
            label="Contact outcome"
            required
            error={errors.contactOutcome}
          >
            <Select id="contactOutcome" {...register("contactOutcome")}>
              <option value="">Select outcome</option>
              {LEAD_CONTACT_OUTCOMES.map((outcome) => (
                <option key={outcome.value} value={outcome.value}>
                  {outcome.label}
                </option>
              ))}
            </Select>
          </FormField>
        )}
        {canMarkAsWon && (
          <label
            htmlFor="markAsWon"
            className="flex cursor-pointer items-center gap-2 text-sm text-ink"
          >
            <input
              id="markAsWon"
              type="checkbox"
              checked={status === "WON"}
              onChange={(event) => {
                setValue("status", event.target.checked ? "WON" : "CONTACTED", {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
              className="size-4 accent-[#3fa535]"
            />
            Mark as Won
          </label>
        )}
        {canMarkAsLost && (
          <label
            htmlFor="markAsLost"
            className="flex cursor-pointer items-center gap-2 text-sm text-ink"
          >
            <input
              id="markAsLost"
              type="checkbox"
              checked={status === "LOST"}
              onChange={(event) =>
                setValue("status", event.target.checked ? "LOST" : "CONTACTED", {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              className="size-4 accent-[#3fa535]"
            />
            Mark as Lost
          </label>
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