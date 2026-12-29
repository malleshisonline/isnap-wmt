import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { FormField,Input,Select,Textarea } from "../../../../../components/ui/FormField";
import MultiSelect from "../../../../../components/ui/MultiSelect";
import { useDepartmentOptions } from "../hooks/useDepartments";
import { departmentSchema } from "../schemas/departmentsSchema";
import { toastFormErrors } from "../../../../../lib/toast";

const Detail = ({ label, children }) => (
  <div className="rounded-md border border-line bg-field/50 p-4">
    <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
    <dd className="mt-1 break-words text-sm font-medium text-ink">{children || "—"}</dd>
  </div>
);

export default function DepartmentForm({
  department,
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
      .map((e) => {
        const assignedElsewhere = Boolean(e.departmentId && e.departmentId !== departmentId);
        const hint = [
          e.email,
          assignedElsewhere && `Assigned to ${e.departmentName || "another department"}`,
        ]
          .filter(Boolean)
          .join(" · ");

        return {
          value: e.id,
          label: e.name,
          hint,
          disabled: assignedElsewhere,
        };
      }),
  ];
  const managerOptions = [
    ...(department?.manager
      ? [{
          id: department.manager.id,
          name: department.manager.user?.name ?? department.manager.fullName ?? "",
          email: department.manager.user?.email ?? department.manager.email ?? "",
          teamId: department.id,
        }]
      : []),
    ...(options.data?.managers ?? []).filter((manager) => manager.id !== department?.manager?.id),
  ];

  if (readOnly) {
    const manager = department?.manager;
    const members = currentEmployees.filter((employee) => employee.id !== department?.managerId);

    return (
      <div className="flex min-h-full flex-col gap-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Department Name">{department?.name}</Detail>
          <Detail label="Description">{department?.description}</Detail>
        </dl>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">Department Manager</h3>
          {manager ? (
            <div className="rounded-md border border-line bg-surface p-4">
              <p className="font-medium text-ink">{manager.user?.name ?? manager.fullName}</p>
              <p className="mt-1 text-sm text-muted">{manager.user?.email ?? manager.email}</p>
            </div>
          ) : (
            <p className="rounded-md border border-line bg-field/50 p-4 text-sm text-muted">No manager assigned.</p>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">
            Team Members <span className="font-normal text-muted">({members.length})</span>
          </h3>
          {members.length ? (
            <ul className="divide-y divide-line rounded-md border border-line">
              {members.map((employee) => (
                <li key={employee.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-medium text-ink">{employee.user?.name ?? employee.fullName}</span>
                  <span className="text-sm text-muted">{employee.user?.email ?? employee.email}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-md border border-line bg-field/50 p-4 text-sm text-muted">No team members assigned.</p>
          )}
        </section>

        <div className="mt-auto flex justify-end pt-4">
          <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2">
        <FormField id="name" label="Department Name" required error={errors.name}>
          <Input id="name" placeholder="Department Name" {...register("name")} />
        </FormField>

        <FormField id="managerId" label="Manager" error={errors.managerId}>
          <Controller
            name="managerId"
            control={control}
            render={({ field }) => (
              <Select id="managerId" disabled={options.isPending} {...field}>
                <option value="">{options.isPending ? "Loading managers..." : "Select manager (optional)"}</option>
                {managerOptions.map((manager) => {
                  const busy = Boolean(manager.teamId) && manager.teamId !== departmentId;
                  return (
                    <option key={manager.id} value={manager.id} disabled={busy}>
                      {manager.name} ({manager.email}){busy ? " - already manages a department" : ""}
                    </option>
                  );
                })}
              </Select>
            )}
          />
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
                  emptyText="No employees found."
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