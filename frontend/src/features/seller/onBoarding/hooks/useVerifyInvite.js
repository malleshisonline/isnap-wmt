import { useQuery } from "@tanstack/react-query";
import { verifyInviteToken } from "../api/onboardingApi";

// useQuery sends one request, even under React StrictMode
export const useVerifyInvite = (token) =>
  useQuery({
    queryKey: ["onboarding-verify", token],
    queryFn: () => verifyInviteToken(token),
    enabled: Boolean(token),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
