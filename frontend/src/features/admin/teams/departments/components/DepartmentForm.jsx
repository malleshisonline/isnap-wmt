import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { FormField,Input,Select,Textarea } from "../../../../../components/ui/FormField";
import MultiSelect from "../../../../../components/ui/MultiSelect";
import { useDepartmentOptions } from "../hooks/useDepartments";
import { departmentSchema } from "../schemas/departmentsSchema";

export default function DepartmentForm({
  defaultValues,
  departmentId, // set when editing, so the current manager stays selectable
  currentEmployees = [], // employees already in the department (edit and view)
  readOnly = false,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
  serverError,
  children, // extra content shown above the buttons
}) {
  const { register, control, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(departmentSchema),
    defaultValues,
  });
  const options = useDepartmentOptions();

  // Current employees first, then anyone still unassigned.
  const employeeOptions = [
    ...currentEmployees.map((e) => ({ value: e.id, label: e.user.name, hint: e.user.email })),
    ...(options.data?.employees ?? [])
      .filter((e) => !currentEmployees.some((c) => c.id === e.id))
      .map((e) => ({ value: e.id, label: e.name, hint: e.email })),
  ];

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2">
        <FormField id="name" label="Department Name" required error={errors.name}>
          <Input id="name" placeholder="Department Name" {...register("name")} />
        </FormField>

        <FormField id="managerId" label="Manager" error={errors.managerId}>
          <Select id="managerId" disabled={options.isPending} {...register("managerId")}>
            <option value="">{options.isPending ? "Loading managers..." : "Select manager (optional)"}</option>
            {options.data?.managers.map((m) => {
              const busy = Boolean(m.teamId) && m.teamId !== departmentId;
              return (
                <option key={m.id} value={m.id} disabled={busy}>
                  {m.name} ({m.email}){busy ? " - already manages a department" : ""}
                </option>
              );
            })}
          </Select>
        </FormField>

        <FormField id="description" label="Description" error={errors.description} className="md:col-span-2">
          <Textarea id="description" placeholder="Description" {...register("description")} />
        </FormField>

        <FormField id="employeeIds" label="Employees" className="md:col-span-2">
            <Controller
              name="employeeIds"
              control={control}
              render={({ field }) => (
                <MultiSelect
                  id="employeeIds"
                  loading={options.isPending}
                  placeholder="Select employees (optional)"
                  emptyText="No available employees. Everyone is already in a department."
                  options={employeeOptions}
                  selected={field.value}
                  onChange={field.onChange}
                />
              )}
            />
        </FormField>
      </fieldset>

      {children}

      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}
      {options.isError && <p role="alert" className="mt-4 text-sm text-red-600">Couldn't load managers and employees.</p>}

      <div className="mt-auto flex justify-end gap-3 pt-8">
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