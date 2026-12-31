import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Select } from "../../../components/ui/FormField";
import { useUpdateProfile } from "../hooks/useAccount";
import { EDITABLE, profileSchema, readOnlyFacts } from "../schemas/accountSchemas";
import AccountCard from "./AccountCard";
import { primaryButton } from "./styles";

export default function ProfileForm({ profile }) {
  const fields = EDITABLE[profile.role];
  const valuesOf = (source) => Object.fromEntries(fields.map((field) => [field.name, source[field.name] ?? ""]));
  const save = useUpdateProfile();
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(profileSchema(profile.role)),
    defaultValues: valuesOf(profile),
  });

  return (
    <AccountCard title="Personal Details">
      <form noValidate onSubmit={handleSubmit((values) => save.mutate(values, { onSuccess: (saved) => reset(valuesOf(saved)) }))}>
        <div className="grid gap-5 sm:grid-cols-2">
          {fields.map(({ name, label, options, optional, type = "text", autoComplete }) => (
            <FormField key={name} id={name} label={label} required={!optional} error={errors[name]}>
              {options ? (
                <Select id={name} {...register(name)}>
                  {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                </Select>
              ) : (
                <Input id={name} type={type} autoComplete={autoComplete} aria-invalid={!!errors[name]} {...register(name)} />
              )}
            </FormField>
          ))}
        </div>
        <dl className="mt-6 grid gap-x-5 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
          {readOnlyFacts(profile).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5 break-words text-sm font-medium text-ink">{value || "Not added"}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">
            {profile.role === "ADMIN" ? "The login email can't be changed here." : "To change the details above, contact your admin."}
          </p>
          <button type="submit" disabled={!isDirty || save.isPending} className={primaryButton}>
            {save.isPending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </AccountCard>
  );
}
