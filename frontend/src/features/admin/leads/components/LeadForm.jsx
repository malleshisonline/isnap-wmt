import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import { useDepartmentLookup } from "../../teams/departments/hooks/useDepartments";
import { LEAD_SOURCES, LEAD_STATUSES, leadSchema } from "../schemas/leadSchema";
import { useDepartmentsQuery } from "../../teams/departments/hooks/useDepartments"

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
  const { register, watch, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(leadSchema),
    defaultValues,
  });
  const teams = useDepartmentLookup();
  const source = watch("source");
  const status = watch("status");

  // WON is set by converting the lead to a seller, so it can't be picked or changed here.
  const isWon = defaultValues.status === "WON";
  const statusOptions = LEAD_STATUSES.filter((s) => s.value !== "WON" || isWon);

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, (errs) => console.log("Form errors:", errs))} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className={`grid min-w-0 gap-x-8 gap-y-5 ${GRID[columns]}`}>
        <FormField id="phone" label="Customer Mobile Number" required error={errors.phone}>
          <Input id="phone" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number" {...register("phone")} />
        </FormField>
        <FormField id="customerName" label="Customer Name" required error={errors.customerName}>
          <Input id="customerName" placeholder="Customer Name" {...register("customerName")} />
        </FormField>
        <FormField id="email" label="Email ID" error={errors.email}>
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
        <FormField id="followUpDate" label="Follow up date">
          <div className="grid grid-cols-2 gap-2">
            <Input id="followUpDate" type="date" {...register("followUpDate")} />
            <Input type="time" aria-label="Follow up time" {...register("followUpTime")} />
          </div>
        </FormField>
        <FormField id="departmentId" label="Team" required error={errors.departmentId}>
          <Select id="departmentId" disabled={teams.isPending} {...register("departmentId")}>
            <option value="">
              {teams.isPending ? "Loading teams..." : departments.length === 0 ? "No teams available" : "Select team"}
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
        </FormField>

        {showStatus && (
          <FormField id="status" label="Status" error={errors.status}>
            <Select id="status" disabled={isWon} {...register("status")}>
              {statusOptions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
            {isWon && <p className="mt-1 text-xs text-muted">Won leads are set by converting to a seller.</p>}
          </FormField>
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
      {teams.isError && <p role="alert" className="mt-4 text-sm text-red-600">Couldn't load teams.</p>}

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