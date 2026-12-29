import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select } from "../../../../../components/ui/FormField";
import { stateSchema } from "../schemas/stateSchema";
import { toastFormErrors } from "../../../../../lib/toast";

export default function StateForm({
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
  serverError,
  readOnly = false,
}) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(stateSchema),
    defaultValues,
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2">
        <FormField id="name" label="State Name" required error={errors.name} className="md:col-span-full">
          <Input id="name" placeholder="Enter state name" {...register("name")} />
        </FormField>
        <FormField id="status" label="Status" required error={errors.status} className="md:col-span-full">
          <Select id="status" {...register("status")}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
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
