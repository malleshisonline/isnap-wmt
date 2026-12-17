import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../../../lib/errorMessage";
import { acceptInvitation, verifyInvitation } from "../api/authApi";
import { AuthCard, Field, SubmitButton } from "../../../layouts/AuthUI";
import {
  acceptInvitationSchema,
  TOKEN_PATTERN,
} from "../schemas/invitationSchema";
import { useState } from "react";
import { EyeOff, Eye } from "lucide-react";

const REDIRECT_DELAY_MS = 2500;

export default function AcceptInvitationPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const hasToken = TOKEN_PATTERN.test(token);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Check the link when the page opens.
  const check = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => verifyInvitation(token),
    enabled: hasToken,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const accept = useMutation({ mutationFn: acceptInvitation });

  // After the password is set, go to the login page.
  useEffect(() => {
    if (!accept.isSuccess) return;
    const timer = setTimeout(
      () =>
        navigate("/login", {
          replace: true,
          state: { notice: accept.data.message },
        }),
      REDIRECT_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [accept.isSuccess, accept.data, navigate]);

  const asideLink = (
    <p className="mt-3 text-center text-sm text-gray-600">
      Please ask your administrator to send a new invitation.
    </p>
  );

  if (!hasToken) {
    return (
      <AuthCard title="Accept Invitation">
        <p role="alert" className="text-center text-sm text-red-600">
          Invalid invitation link.
        </p>
        {asideLink}
      </AuthCard>
    );
  }

  if (check.isPending) {
    return (
      <AuthCard title="Accept Invitation">
        <p role="status" className="text-center text-sm text-gray-600">
          Checking your invitation...
        </p>
      </AuthCard>
    );
  }

  if (check.isError) {
    return (
      <AuthCard title="Accept Invitation">
        <p role="alert" className="text-center text-sm text-red-600">
          {errorMessage(
            check.error,
            "We couldn't check this invitation. Try again later.",
          )}
        </p>
        {asideLink}
      </AuthCard>
    );
  }

  if (accept.isSuccess) {
    return (
      <AuthCard title="You're all set">
        <p role="status" className="text-center text-sm text-gray-700">
          {accept.data.message}
        </p>
        <p className="mt-3 text-center text-sm text-gray-600">
          Taking you to the login page...{" "}
          <Link to="/login" replace className="text-[#3fa535] underline">
            Go now
          </Link>
        </p>
      </AuthCard>
    );
  }

  const { name, email } = check.data.user;

  return (
    <AuthCard title={`Welcome, ${name}`}>
      <p className="mb-6 text-center text-sm text-gray-600">
        Set a password for{" "}
        <span className="font-medium text-gray-800">{email}</span> to activate
        your account.
      </p>
      <form
        noValidate
        onSubmit={handleSubmit(({ password }) =>
          accept.mutate({ token, password }),
        )}
        className="space-y-5"
      >
        <div>
          <Field
            id="password"
            label="Password"
            icon={Lock}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Password"
            error={errors.password}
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
            {...register("password")}
          />
          <p className="mt-1 text-xs text-gray-500">
            Use 12 to 128 characters.
          </p>
        </div>
        <Field
          id="confirmPassword"
          label="Confirm Password"
          icon={Lock}
          type={showConfirmPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Confirm Password"
          error={errors.confirmPassword}
          trailing={
            <button
              type="button"
              onClick={() => setShowConfirmPassword((value) => !value)}
              className="shrink-0 text-slate-500 hover:text-green-700"
              aria-label={
                showConfirmPassword ? "Hide password" : "Show password"
              }
            >
             {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          }
          {...register("confirmPassword")}
        />
        {accept.isError && (
          <p role="alert" className="text-center text-sm text-red-600">
            {errorMessage(
              accept.error,
              "Couldn't activate your account. Try again.",
            )}
          </p>
        )}
        <SubmitButton pending={accept.isPending}>SET PASSWORD</SubmitButton>
      </form>
    </AuthCard>
  );
}
