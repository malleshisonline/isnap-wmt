import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, Lock, LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { resetPassword } from "../api/authApi";
import { AuthCard, Field, SubmitButton } from "../../../components/shared/AuthUI";
import { resetSchema } from "../schemas/passwordSchemas";
import { useState } from "react";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const validToken = /^[a-f0-9]{64}$/i.test(token);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const { mutate, isPending, data, error } = useMutation({ mutationFn: resetPassword });

  const requestNew = (
    <Link to="/forgot-password" className="text-[#3fa535] underline">Request a new link</Link>
  );

  return (
    <AuthCard title="Reset Password">
      {!validToken ? (
        <p className="text-center text-sm text-gray-700">This reset link is invalid. {requestNew}</p>
      ) : data ? (
        <p role="status" className="text-center text-sm text-gray-700">{data.message}</p>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit(({ newPassword }) => mutate({ token, newPassword }))}
          className="space-y-5"
        >
          <div className="">
          <Field
            id="newPassword"
            label="New Password"
            icon={Lock}
            type={showPassword ? "text" : "password"}
            placeholder="Enter new password"
            autoComplete="new-password"
            error={errors.newPassword}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="shrink-0 text-slate-500 hover:text-green-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            }
            {...register("newPassword")}
          />
          </div>
          <Field
            id="confirmPassword"
            label="Confirm Password"
            icon={LockKeyhole}
            type={showConfirmPassword ? "text" : "password"}
            placeholder="Confirm new password"
            autoComplete="new-password"
            error={errors.confirmPassword}

            trailing={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((value) => !value)}
                className="shrink-0 text-slate-500 hover:text-green-700"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            }
            {...register("confirmPassword")}
          />
          {error && (
            <p role="alert" className="text-center text-sm text-red-600">
              {error.response?.data?.message ?? "Couldn't reset the password."} {requestNew}
            </p>
          )}
          <SubmitButton pending={isPending}>RESET PASSWORD</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}