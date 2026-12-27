import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { FormField, Input } from "../../../../components/ui/FormField";
import { useSendCode, useSignAgreement } from "../hooks/useAgreement";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { signFormSchema } from "../schemas/agreementSchema";

export default function SignAgreementForm({ agreement, onReload }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(signFormSchema),
    defaultValues: { signerName: "", accepted: false, otp: "" },
  });
  const code = useSendCode();
  const sign = useSignAgreement();
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const requestCode = () => {
    sign.reset();
    code.mutate(undefined, { onSuccess: () => setSeconds(60) });
  };

  const onSubmit = ({ signerName, accepted, otp }) =>
    sign.mutate({ agreementId: agreement.id, contentHash: agreement.contentHash, signerName, accepted, otp });

  const error = sign.error || code.error;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="mx-auto w-full max-w-3xl space-y-6 rounded-xl border border-line bg-surface p-5 shadow-sm sm:p-7">
      <h2 className="text-xl font-semibold text-ink">Sign the agreement</h2>

      <FormField id="signerName" label="Your full name" required error={errors.signerName} className="max-w-xl">
        <Input id="signerName" autoComplete="name" {...register("signerName")} />
      </FormField>

      <div>
        <label className="flex max-w-xl items-start gap-3 text-sm leading-6 text-ink">
          <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[#14461a]" {...register("accepted")} />
          I have read the agreement and I am authorised to accept it for my business.
        </label>
        {errors.accepted && <p role="alert" className="mt-1 text-sm text-red-600">{errors.accepted.message}</p>}
      </div>

      <div className="grid max-w-xl gap-3 sm:grid-cols-[minmax(0,18rem)_max-content] sm:items-end">
        <div className="w-full">
          <FormField id="otp" label="Code sent to your email" required error={errors.otp}>
            <Input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              {...register("otp")}
            />
          </FormField>
        </div>
        <button type="button" onClick={requestCode} disabled={code.isPending || seconds > 0} className="h-12 w-full cursor-pointer rounded-md border border-[#268b1a] px-5 text-sm font-semibold text-[#1f6b1f] transition-colors hover:bg-green-50 disabled:cursor-default disabled:opacity-60 sm:w-auto sm:justify-self-start">
          {code.isPending ? "Sending..." : seconds > 0 ? `Resend in ${seconds}s` : code.isSuccess ? "Resend code" : "Send code"}
        </button>
      </div>

      {code.isSuccess && <p role="status" className="text-sm text-green-700">Code sent. Check your email.</p>}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {onboardingErrorMessage(error)}
          {sign.error?.response?.status === 409 && (
            <button type="button" onClick={onReload} className="ml-2 cursor-pointer underline">Reload agreement</button>
          )}
        </p>
      )}

      <div className="flex justify-end border-t border-line pt-4">
        <button type="submit" disabled={sign.isPending} className="h-12 w-full cursor-pointer rounded-lg bg-[#14461a] px-6 font-semibold text-white transition-colors hover:bg-[#103b16] disabled:cursor-default disabled:opacity-60 sm:w-auto">
          {sign.isPending ? "Signing..." : "Sign and continue to payment"}
        </button>
      </div>
    </form>
  );
}
