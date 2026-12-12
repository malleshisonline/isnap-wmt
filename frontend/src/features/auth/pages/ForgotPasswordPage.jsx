import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { forgotPassword } from "../api/authApi";
import { AuthCard, Field, SubmitButton } from "../../../components/shared/AuthUI";
import { forgotSchema } from "../schemas/passwordSchemas";

export default function ForgotPasswordPage() {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });
  const { mutate, isPending, data, error } = useMutation({ mutationFn: forgotPassword });

  return (
    <AuthCard title="Forgot Password">
      {data ? (
        <p role="status" className="text-center text-sm text-gray-700">{data.message}</p>
      ) : (
        <form noValidate onSubmit={handleSubmit((v) => mutate(v))} className="space-y-5">
          <Field
            id="email"
            label="Registered Email"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="Email"
            error={errors.email}
            {...register("email")}
          />
          {error && (
            <p role="alert" className="text-center text-sm text-red-600">
              {error.response?.data?.message ?? "Couldn't send the link. Try again."}
            </p>
          )}
          <SubmitButton pending={isPending}>SEND RESET LINK</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}