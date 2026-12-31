import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../../components/ui/FormField";
import MultiSelect from "../../../../../components/ui/MultiSelect";
import { errorMessage } from "../../../../../lib/errorMessage";
import { toastFormErrors } from "../../../../../lib/toast";
import { useSaveTask } from "../hooks/useTaskTemplates";
import {
  formToPayload, PRIORITIES, REPEATS, SCOPES, taskSchema, taskToForm, WEEK_DAYS,
} from "../schemas/taskSchema";

function WeekDays({ value, onChange }) {
  const toggle = (day) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day]);
  return (
    <div id="task-weekdays" role="group" aria-label="Days of the week" className="flex flex-wrap gap-2">
      {WEEK_DAYS.map(([day, name]) => (
        <button
          key={day}
          type="button"
          aria-pressed={value.includes(day)}
          onClick={() => toggle(day)}
          className={`h-12 cursor-pointer rounded-md border px-4 text-sm ${value.includes(day) ? "border-[#3fa535] bg-green-50 font-medium text-green-700" : "border-line bg-field text-ink"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export default function TaskForm({ service, task, nextOrder, onCancel, onSaved }) {
  const { mutate, isPending, error } = useSaveTask();
  const { register, handleSubmit, control, formState: { errors } } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: taskToForm(task, nextOrder),
  });
  const [scope, repeat] = useWatch({ control, name: ["scope", "repeat"] });

  // A marketplace the service no longer offers stays visible, so it can be removed
  const offered = new Set(service.marketplaces.map((m) => m.id));
  const dropped = (task?.marketplaces ?? []).filter((m) => !offered.has(m.id));
  const marketplaceOptions = [
    ...service.marketplaces.map((m) => ({ value: m.id, label: m.name })),
    ...dropped.map((m) => ({ value: m.id, label: m.name, hint: "No longer offered" })),
  ];
  const scopes = Object.keys(SCOPES).filter((key) =>
    key === "PER_SERVICE" || service.needsMarketplaces || key === task?.scope);

  const submit = (values) =>
    mutate({ serviceId: service.id, taskId: task?.id, payload: formToPayload(values) }, { onSuccess: onSaved });

  return (
    <form noValidate onSubmit={handleSubmit(submit, toastFormErrors)} className="space-y-5 rounded-lg border border-[#3fa535] p-4">
      <h3 className="text-sm font-semibold text-ink">{task ? `Edit ${task.title}` : "New task"}</h3>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField id="task-title" label="Title" required error={errors.title} className="md:col-span-full">
          <Input id="task-title" placeholder="e.g. Register the seller account" {...register("title")} />
        </FormField>
        <FormField id="task-instructions" label="Instructions" error={errors.instructions} className="md:col-span-full">
          <Textarea id="task-instructions" placeholder="What the employee should do" {...register("instructions")} />
        </FormField>

        <FormField id="task-priority" label="Priority" required error={errors.priority}>
          <Select id="task-priority" {...register("priority")}>
            {Object.entries(PRIORITIES).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </FormField>
        <FormField id="task-due" label="Working days to finish (0 = same day)" required error={errors.dueDays}>
          <Input id="task-due" inputMode="numeric" {...register("dueDays")} />
        </FormField>

        <FormField id="task-scope" label="Create this task" required error={errors.scope}>
          <Select id="task-scope" {...register("scope")}>
            {scopes.map((key) => <option key={key} value={key}>{SCOPES[key]}</option>)}
          </Select>
        </FormField>
        <FormField id="task-repeat" label="Repeats" required error={errors.repeat}>
          <Select id="task-repeat" {...register("repeat")}>
            {Object.entries(REPEATS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </FormField>

        {scope === "PER_MARKETPLACE" && (
          <FormField id="task-marketplaces" label="Only for these marketplaces (optional)" error={errors.marketplaceIds} className="md:col-span-full">
            <Controller
              control={control}
              name="marketplaceIds"
              render={({ field }) => (
                <MultiSelect id="task-marketplaces" options={marketplaceOptions} selected={field.value} onChange={field.onChange} placeholder="Every marketplace the seller chose" />
              )}
            />
          </FormField>
        )}
        {repeat === "WEEKLY" && (
          <FormField id="task-weekdays" label="On these days" required error={errors.weekDays} className="md:col-span-full">
            <Controller control={control} name="weekDays" render={({ field }) => <WeekDays value={field.value} onChange={field.onChange} />} />
          </FormField>
        )}
        {repeat === "MONTHLY" && (
          <FormField id="task-monthday" label="Day of the month" required error={errors.monthDay}>
            <Input id="task-monthday" inputMode="numeric" placeholder="1 to 31" {...register("monthDay")} />
          </FormField>
        )}
        <FormField id="task-order" label="Order in the list" error={errors.sortOrder}>
          <Input id="task-order" inputMode="numeric" {...register("sortOrder")} />
        </FormField>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error)}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Cancel</button>
        <button type="submit" disabled={isPending} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
          {isPending ? "Saving..." : "Save task"}
        </button>
      </div>
    </form>
  );
}
