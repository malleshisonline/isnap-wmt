import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../../components/ui/FormField";
import { useDepartmentLookup } from "../../../teams/departments/hooks/useDepartments";
import { groupResource } from "../../catalogue-shared/resource";
import { serviceSchema } from "../schemas/serviceSchema";
import { toastFormErrors } from "../../../../../lib/toast";

// Keeps the saved choice visible while the list loads, or when it is now inactive
const withCurrent = (options = [], current) =>
  current && !options.some((option) => option.id === current.id) ? [current, ...options] : options;

// Details tab: everything about a service except its marketplaces and prices
export default function ServiceForm({
  defaultValues, currentGroup, currentDepartment, onSubmit, onCancel,
  isSubmitting, submitLabel, serverError, readOnly = false,
}) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(serviceSchema),
    defaultValues,
  });
  const groupsQuery = groupResource.useOptions();
  const departmentsQuery = useDepartmentLookup();
  const groups = withCurrent(groupsQuery.data?.groups, currentGroup);
  const departments = withCurrent(departmentsQuery.data, currentDepartment);
  const loadFailed = groupsQuery.isError || departmentsQuery.isError;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)}>
      <fieldset disabled={readOnly} className="grid min-w-0 gap-5 md:grid-cols-2">
        <FormField id="name" label="Service name" required error={errors.name}>
          <Input id="name" placeholder="e.g. Catalogue Live" {...register("name")} />
        </FormField>
        <FormField id="serviceCode" label="Service code" required error={errors.serviceCode}>
          <Input id="serviceCode" placeholder="e.g. CATALOGUE_LIVE" {...register("serviceCode")} />
        </FormField>
        <FormField id="groupId" label="Group" required error={errors.groupId}>
          <Select id="groupId" {...register("groupId")}>
            <option value="">Select group</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
        </FormField>
        <FormField id="departmentId" label="Department" required error={errors.departmentId}>
          <Select id="departmentId" {...register("departmentId")}>
            <option value="">Select department</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </FormField>
        <FormField id="gst" label="GST %" error={errors.gst}>
          <Input id="gst" inputMode="decimal" placeholder="e.g. 18" {...register("gst")} />
        </FormField>
        <FormField id="sortOrder" label="Sort order" error={errors.sortOrder}>
          <Input id="sortOrder" inputMode="numeric" {...register("sortOrder")} />
        </FormField>
        <FormField id="turnaround" label="Turnaround" error={errors.turnaround} className="md:col-span-full">
          <Input id="turnaround" placeholder="e.g. 5 to 7 working days per 50 SKUs" {...register("turnaround")} />
        </FormField>
        <FormField id="description" label="Description" error={errors.description} className="md:col-span-full">
          <Textarea id="description" {...register("description")} />
        </FormField>
        <FormField id="inclusions" label="What's included (one per line)" error={errors.inclusions} className="md:col-span-full">
          <Textarea id="inclusions" rows={8} placeholder={"Keyword research\nUpload and quality check"} {...register("inclusions")} />
        </FormField>
      </fieldset>

      {loadFailed && <p role="alert" className="mt-4 text-sm text-red-600">Couldn't load the groups or departments. Reload the page.</p>}
      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}
      {!readOnly && (
        <div className="flex justify-end gap-3 pt-8">
          {onCancel && (
            <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Cancel</button>
          )}
          <button type="submit" disabled={isSubmitting} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
