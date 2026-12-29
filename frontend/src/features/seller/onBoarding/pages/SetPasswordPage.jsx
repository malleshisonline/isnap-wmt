import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useOutletContext } from "react-router-dom";
import { FormField, Input } from "../../../../components/ui/FormField";
import { acceptInvitationSchema } from "../../../auth/schemas/invitationSchema";
import { setPassword } from "../api/passwordApi";
import PaymentReceived from "../components/PaymentReceived";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { usePayment } from "../hooks/usePayment";

export default function SetPasswordPage() {
  const { loginEmail } = useOutletContext();
  const { data: payment } = usePayment();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const save = useMutation({
    mutationFn: ({ password }) => setPassword(password),
    onSuccess: ({ message }) => {
      navigate("/login", { replace: true, state: { notice: message, email: loginEmail } });
      // Onboarding is over, so the browser's Back button must not show it again
      queryClient.removeQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith("onboarding-") });
    },
  });

  const type = visible ? "text" : "password";

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <h1 className="text-3xl font-bold text-ink">Set Password</h1>
        <p className="mt-1 text-muted">Last step. Choose a password to activate your account.</p>
      </div>

      {payment && <PaymentReceived amount={payment.amount} paymentId={payment.paymentId} />}

      <form noValidate onSubmit={handleSubmit((values) => save.mutate(values))} className="max-w-md space-y-5">
        <FormField id="email" label="Login email">
          <Input id="email" type="email" autoComplete="username" value={loginEmail} readOnly />
        </FormField>
        <FormField id="password" label="Password" required error={errors.password}>
          <Input id="password" type={type} autoComplete="new-password" aria-describedby="password-hint" aria-invalid={Boolean(errors.password)} {...register("password")} />
          <p id="password-hint" className="mt-1 text-xs text-muted">Use 12 to 128 characters.</p>
        </FormField>
        <FormField id="confirmPassword" label="Confirm password" required error={errors.confirmPassword}>
          <Input id="confirmPassword" type={type} autoComplete="new-password" aria-invalid={Boolean(errors.confirmPassword)} {...register("confirmPassword")} />
        </FormField>
        <button type="button" onClick={() => setVisible((value) => !value)} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          {visible ? "Hide passwords" : "Show passwords"}
        </button>

        {save.error && <p role="alert" className="text-sm text-red-600">{onboardingErrorMessage(save.error)}</p>}
        <button type="submit" disabled={save.isPending} className="h-12 w-full cursor-pointer rounded-lg bg-[#14461a] px-6 font-semibold text-white transition-colors hover:bg-[#103b16] disabled:cursor-default disabled:opacity-60 sm:w-auto">
          {save.isPending ? "Saving..." : "Set password and go to login"}
        </button>
      </form>
    </div>
  );
}
