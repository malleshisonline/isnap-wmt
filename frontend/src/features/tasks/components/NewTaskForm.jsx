import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../components/ui/FormField";
import { errorMessage } from "../../../lib/errorMessage";
import { toastFormErrors } from "../../../lib/toast";
import { PRIORITIES } from "../../admin/master-data/task-templates/schemas/taskSchema";
import { firstStartDate, marketplaceLabel } from "../../admin/service-delivery/schemas/deliverySchema";
import { useAddTask } from "../hooks/useTasks";
import { newTaskSchema } from "../schemas/tasksSchema";

export default function NewTaskForm({ service, onSaved }) {
  const { mutate, isPending, error } = useAddTask();
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(newTaskSchema),
    defaultValues: { title: "", instructions: "", priority: "MEDIUM", dueDate: "", marketplaceId: "" },
  });
  const submit = ({ instructions, marketplaceId, ...rest }) =>
    mutate(
      { serviceId: service.id, payload: { ...rest, instructions: instructions || null, marketplaceId: marketplaceId || null } },
      { onSuccess: onSaved },
    );

  return (
    <form noValidate onSubmit={handleSubmit(submit, toastFormErrors)} className="grid gap-5 md:grid-cols-2">
      <FormField id="new-title" label="Title" required error={errors.title} className="md:col-span-full">
        <Input id="new-title" {...register("title")} />
      </FormField>
      <FormField id="new-instructions" label="Instructions" error={errors.instructions} className="md:col-span-full">
        <Textarea id="new-instructions" placeholder="What the employee should do" {...register("instructions")} />
      </FormField>
      <FormField id="new-priority" label="Priority" required error={errors.priority}>
        <Select id="new-priority" {...register("priority")}>
          {Object.entries(PRIORITIES).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </Select>
      </FormField>
      <FormField id="new-due" label="Deadline (Monday to Saturday)" required error={errors.dueDate}>
        <Input id="new-due" type="date" min={firstStartDate()} {...register("dueDate")} />
      </FormField>
      {service.marketplaces.length > 0 && (
        <FormField id="new-marketplace" label="Marketplace" error={errors.marketplaceId}>
          <Select id="new-marketplace" {...register("marketplaceId")}>
            <option value="">Whole service</option>
            {service.marketplaces.map((m) => <option key={m.id} value={m.id}>{marketplaceLabel(m)}</option>)}
          </Select>
        </FormField>
      )}
      {error && <p role="alert" className="text-sm text-red-600 md:col-span-full">{errorMessage(error)}</p>}
      <div className="flex justify-end md:col-span-full">
        <button type="submit" disabled={isPending} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
          {isPending ? "Adding..." : "Add task"}
        </button>
      </div>
    </form>
  );
}
