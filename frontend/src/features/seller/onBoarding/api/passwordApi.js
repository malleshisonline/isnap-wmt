import { onboardingClient } from "./onboardingClient";

export const setPassword = async (password) =>
  (await onboardingClient.post("/seller-portal/onboarding/password", { password })).data;
