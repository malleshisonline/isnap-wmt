import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import { BUSINESS_TYPES, LEAD_STATUSES, leadSchema } from "../schemas/leadSchema";

const GRID = { 2: "md:grid-cols-2", 3: "md:grid-cols-2 xl:grid-cols-3" };

export default function LeadForm({
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
  serverError,
  readOnly = false,
  columns = 3,
}) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(leadSchema),
    defaultValues,
  });
  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className={`grid min-w-0 gap-x-8 gap-y-5 ${GRID[columns]}`}>
        <FormField id="customerMobile" label="Customer Mobile Number" required error={errors.customerMobile}>
          <Input id="customerMobile" inputMode="numeric" maxLength={10} placeholder="Customer Mobile Number" {...register("customerMobile")} />
        </FormField>
        <FormField id="customerName" label="Customer Name" required error={errors.customerName}>
          <Input id="customerName" placeholder="Customer Name" {...register("customerName")} />
        </FormField>
        <FormField id="businessType" label="Business Type">
          <Select id="businessType" {...register("businessType")}>
            <option value="">Business Type</option>
            {BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </FormField>

        <FormField id="email" label="Email ID" error={errors.email}>
          <Input id="email" type="email" placeholder="Email ID" {...register("email")} />
        </FormField>
        <FormField id="leadSource" label="Lead Source">
          <Input id="leadSource" placeholder="Lead Source" {...register("leadSource")} />
        </FormField>
        <FormField id="followUpDate" label="Follow up date">
          <div className="grid grid-cols-2 gap-2">
            <Input id="followUpDate" type="date" {...register("followUpDate")} />
            <Input type="time" aria-label="Follow up time" {...register("followUpTime")} />
          </div>
        </FormField>

        <FormField id="teamId" label="Team ID" required error={errors.teamId}>
          <Input id="teamId" placeholder="Team ID" {...register("teamId")} />
        </FormField>
        <FormField id="status" label="Status" required error={errors.status}>
          <Select id="status" {...register("status")}>
            {LEAD_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </FormField>
        <FormField id="leadDetails" label="Lead Details" required error={errors.leadDetails} className="md:col-span-full">
          <Textarea id="leadDetails" placeholder="Lead Details" {...register("leadDetails")} />
        </FormField>
      </fieldset>

      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}
      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-gray-200 bg-gray-100 px-6 text-sm text-gray-700">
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