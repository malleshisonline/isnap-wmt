import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormField, Input } from "../../../components/ui/FormField";
import { useChangePassword } from "../hooks/useAccount";
import { changePasswordSchema } from "../schemas/accountSchemas";
import AccountCard from "./AccountCard";
import { primaryButton } from "./styles";

const FIELDS = [
  ["currentPassword", "Current Password", "current-password"],
  ["newPassword", "New Password", "new-password"],
  ["confirmPassword", "Confirm New Password", "new-password"],
];

export default function PasswordForm() {
  const [visible, setVisible] = useState(false);
  const change = useChangePassword();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  return (
    <AccountCard title="Change Password" text="Use at least 8 characters. Your other devices will be logged out.">
      <form noValidate onSubmit={handleSubmit((values) => change.mutate(values, { onSuccess: () => reset() }))} className="space-y-5">
        {FIELDS.map(([name, label, autoComplete]) => (
          <FormField key={name} id={name} label={label} required error={errors[name]}>
            <Input id={name} type={visible ? "text" : "password"} autoComplete={autoComplete} aria-invalid={!!errors[name]} {...register(name)} />
          </FormField>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex h-11 cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className="size-4 accent-[#268b1a]" />
            Show passwords
          </label>
          <button type="submit" disabled={change.isPending} className={primaryButton}>
            {change.isPending ? "Saving..." : "Change password"}
          </button>
        </div>
      </form>
    </AccountCard>
  );
}
