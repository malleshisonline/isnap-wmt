import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { FormField, Input } from "../../../../components/ui/FormField";
import SignerFields from "./SignerFields";
import { useSendCode, useSignAgreement } from "../hooks/useAgreement";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { signFormSchema } from "../schemas/agreementSchema";
import { toast, toastFormErrors } from "../../../../lib/toast";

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
    code.mutate(undefined, { onSuccess: () => {
      setSeconds(60);
      toast.success("Code sent. Check your email.");
    } });
  };

  const onSubmit = ({ signerName, accepted, otp }) =>
    sign.mutate({ agreementId: agreement.id, contentHash: agreement.contentHash, signerName, accepted, otp });

  const error = sign.error || code.error;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="space-y-6">
      <SignerFields register={register} errors={errors} />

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
