import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import Drawer from "../../../../components/ui/Drawer";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import { errorMessage } from "../../../../lib/errorMessage";
import {
  useCreateRole,
  usePermissionGroups,
  useReplaceRolePermissions,
  useRole,
  useUpdateRole,
} from "../hooks/useAccess";
import { ACCOUNT_TYPES, roleSchema } from "../schemas/accessSchemas";
import PermissionGrid from "./PermissionGrid";
import { toastFormErrors } from "../../../../lib/toast";

const toGrants = (permissions = []) =>
  Object.fromEntries(permissions.map((p) => [p.key, p.scope]));
const toList = (grants) => Object.entries(grants).map(([key, scope]) => ({ key, scope }));

export default function RoleDrawer({ roleId, onClose, onSaved }) {
  const isEdit = !!roleId;
  const role = useRole(roleId);
  const groups = usePermissionGroups();

  const loading = (isEdit && role.isPending) || groups.isPending;
  const loadError = role.error || groups.error;
  const isAdminRole = role.data?.accountType === "ADMIN";

  return (
    <Drawer title={isEdit ? (isAdminRole ? "Admin role" : "Edit Role") : "Add Role"} onClose={onClose}>
      {loading && <div className="h-40 animate-pulse rounded-lg bg-field" />}
      {loadError && <p role="alert" className="text-sm text-red-600">{errorMessage(loadError, "Couldn't load the role.")}</p>}
      {!loading && !loadError && (
        <RoleForm role={isEdit ? role.data : null} groups={groups.data} onClose={onClose} onSaved={onSaved} />
      )}
    </Drawer>
  );
}

function RoleForm({ role, groups, onClose, onSaved }) {
  const isEdit = !!role;
  const isAdminRole = role?.accountType === "ADMIN";
  const create = useCreateRole();
  const update = useUpdateRole();
  const replace = useReplaceRolePermissions();
  const [grants, setGrants] = useState(() => toGrants(role?.permissions));
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");

  const { register, handleSubmit, control, formState: { errors, dirtyFields } } = useForm({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: role?.name ?? "",
      description: role?.description ?? "",
      accountType: role && !isAdminRole ? role.accountType : "EMPLOYEE",
    },
  });

  const isSeller = useWatch({ control, name: "accountType" }) === "SELLER";

  const onSubmit = async (values) => {
    setSaving(true);
    setServerError("");
    try {
      if (!isEdit) {
        await create.mutateAsync({ ...values, description: values.description || null, permissions: toList(grants) });
        onSaved("Role created.");
        return;
      }
      if (dirtyFields.name || dirtyFields.description) {
        await update.mutateAsync({
          id: role.id,
          payload: { name: values.name, description: values.description || null },
        });
      }
      await replace.mutateAsync({ id: role.id, permissions: toList(grants) });
      onSaved("Role updated.");
    } catch (error) {
      setServerError(errorMessage(error, "Couldn't save the role."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="flex min-h-full flex-col gap-6">
      {isAdminRole && (
        <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
          Admins always have full access. This role can't be changed.
        </p>
      )}

      <fieldset disabled={isAdminRole} className="grid gap-5 md:grid-cols-2">
        <FormField id="role-name" label="Role Name" required error={errors.name}>
          <Input id="role-name" placeholder="e.g. BDE, Developer" {...register("name")} />
        </FormField>
        <FormField id="role-type" label="Account Type" required error={errors.accountType}>
          <Select id="role-type" disabled={isEdit} {...register("accountType")}>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </Select>
        </FormField>
        <FormField id="role-description" label="Description" error={errors.description} className="md:col-span-full">
          <Textarea id="role-description" placeholder="What is this role for?" {...register("description")} />
        </FormField>
      </fieldset>

      {!isAdminRole && (
        <section>
          <h3 className="text-sm font-semibold text-ink">Permissions</h3>
          <p className="mb-3 mt-1 text-xs text-muted">
            Own = only their records. Department = their department's records. All = everything.
          </p>
          <PermissionGrid groups={groups} grants={grants} onChange={setGrants} showScope={!isSeller} />
        </section>
      )}

      {serverError && <p role="alert" className="text-sm text-red-600">{serverError}</p>}

      <div className="mt-auto flex justify-end gap-3 pt-4">
        <button type="button" onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-md border border-gray-200 bg-gray-100 px-6 text-sm text-gray-700">
          {isAdminRole ? "Close" : "Cancel"}
        </button>
        {!isAdminRole && (
          <button type="submit" disabled={saving} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60">
            {saving ? "Saving..." : isEdit ? "Save Role" : "Add Role"}
          </button>
        )}
      </div>
    </form>
  );
}
