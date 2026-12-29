import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import Drawer from "../../../../components/ui/Drawer";
import { FormField, Input, Textarea } from "../../../../components/ui/FormField";
import { errorMessage } from "../../../../lib/errorMessage";
import { useCreatePermission, useUpdatePermission } from "../hooks/useAccess";
import { permissionSchema } from "../schemas/accessSchemas";
import { toastFormErrors } from "../../../../lib/toast";

const editSchema = permissionSchema.pick({ label: true, description: true });

export default function PermissionDrawer({ permission, onClose, onSaved }) {
  const isEdit = !!permission;
  const create = useCreatePermission();
  const update = useUpdatePermission();
  const mutation = isEdit ? update : create;

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(isEdit ? editSchema : permissionSchema),
    defaultValues: {
      module: permission?.module ?? "",
      action: permission?.action ?? "",
      label: permission?.label ?? "",
      description: permission?.description ?? "",
    },
  });

  const onSubmit = (values) => {
    const description = values.description || null;
    if (isEdit) {
      update.mutate(
        { id: permission.id, payload: { label: values.label, description } },
        { onSuccess: () => onSaved("Permission updated.") },
      );
    } else {
      create.mutate({ ...values, description }, { onSuccess: () => onSaved("Permission created.") });
    }
  };

  return (
    <Drawer title={isEdit ? "Edit Permission" : "Add Permission"} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="flex min-h-full flex-col gap-6">
        <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          A new permission can be given to roles straight away, but it only controls a screen or
          action once a developer checks it in the code. The key can't be changed later.
        </p>

        <fieldset className="grid gap-5 md:grid-cols-2">
          <FormField id="perm-module" label="Module" required error={errors.module}>
            <Input id="perm-module" placeholder="e.g. reports" disabled={isEdit} {...register("module")} />
          </FormField>
          <FormField id="perm-action" label="Action" required error={errors.action}>
            <Input id="perm-action" placeholder="e.g. view" disabled={isEdit} {...register("action")} />
          </FormField>
          <FormField id="perm-label" label="Label" required error={errors.label} className="md:col-span-full">
            <Input id="perm-label" placeholder="e.g. View reports" {...register("label")} />
          </FormField>
          <FormField id="perm-description" label="Description" error={errors.description} className="md:col-span-full">
            <Textarea id="perm-description" {...register("description")} />
          </FormField>
        </fieldset>

        {mutation.error && (
          <p role="alert" className="text-sm text-red-600">{errorMessage(mutation.error, "Couldn't save the permission.")}</p>
        )}

        <div className="mt-auto flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-md border border-gray-200 bg-gray-100 px-6 text-sm text-gray-700">
            Cancel
          </button>
          <button type="submit" disabled={mutation.isPending} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60">
            {mutation.isPending ? "Saving..." : isEdit ? "Save" : "Add Permission"}
          </button>
        </div>
      </form>
    </Drawer>
  );
}
