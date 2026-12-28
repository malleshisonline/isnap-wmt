import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import VerifyStatus from "../components/VerifyStatus";
import { useVerifyInvite } from "../hooks/useVerifyInvite";
import { tokenSchema } from "../schemas/onboardingSchema";

export default function OnboardingStartPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const parsed = tokenSchema.safeParse(new URLSearchParams(hash.slice(1)).get("token"));
  const { data, error, isError, isFetching, refetch } = useVerifyInvite(
    parsed.success ? parsed.data : null,
  );

  useEffect(() => {
    if (!data) return;
    sessionStorage.removeItem("onboardingToken");
    // The backend exchanged the one-time token for an HttpOnly onboarding session.
    navigate("/onboarding/business-info", { replace: true });
  }, [data, navigate]);

  let status = "checking";
  if (!parsed.success || error?.response?.status === 400) status = "invalid";
  else if (isError && !isFetching) status = "failed";

  return <VerifyStatus status={status} onRetry={() => refetch()} />;
}
