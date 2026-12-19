import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../../components/ui/FormField";
import { serviceSchema } from "../schemas/serviceSchema";

export default function ServiceForm({
  defaultValues,
  departments,
  departmentsLoading,
  departmentsError,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
  serverError,
  readOnly = false,
}) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(serviceSchema),
    defaultValues,
  });
  console.log("departments", departments);
  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, (errs) => console.log("Form errors:", errs))} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2">
        <FormField id="name" label="Service Name" required error={errors.name}>
          <Input id="name" placeholder="Service name" {...register("name")} />
        </FormField>
        <FormField id="serviceCode" label="Service Code" required error={errors.serviceCode}>
          <Input id="serviceCode" placeholder="e.g. MARKETPLACE-SETUP" {...register("serviceCode")} />
        </FormField>
        <FormField id="departmentId" label="Department" required error={errors.departmentId}>
          <Select id="departmentId" {...register("departmentId")} disabled={readOnly || departmentsLoading || Boolean(departmentsError)}>
            <option value="">{departmentsLoading ? "Loading departments..." : "Select department"}</option>
            {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </Select>
        </FormField>
        <FormField id="defaultCost" label="Default Cost (₹)" error={errors.defaultCost}>
          <Input id="defaultCost" type="number" min="0" step="0.01" placeholder="0.00" {...register("defaultCost")} />
        </FormField>
        <FormField id="defaultDuration" label="Default Duration">
          <Input id="defaultDuration" placeholder="e.g. 3 months" {...register("defaultDuration")} />
        </FormField>
        <FormField id="defaultDays" label="Default SLA (days)" error={errors.defaultDays}>
          <Input id="defaultDays" type="number" min="1" step="1" placeholder="Number of days" {...register("defaultDays")} />
        </FormField>
        <FormField id="description" label="Description" className="md:col-span-full">
          <Textarea id="description" placeholder="Describe this service" {...register("description")} />
        </FormField>
      </fieldset>

      {departmentsError && <p role="alert" className="mt-4 text-sm text-red-600">{departmentsError}</p>}
      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}
      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-gray-200 bg-gray-100 px-6 text-sm text-gray-700">
          {readOnly ? "Close" : "Cancel"}
        </button>
        {!readOnly && (
          <button type="submit" disabled={isSubmitting || departmentsLoading || Boolean(departmentsError)} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60">
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}