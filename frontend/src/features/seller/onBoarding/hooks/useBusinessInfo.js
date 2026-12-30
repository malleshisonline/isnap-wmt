import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../../../lib/errorMessage";
import { getOnboardingSession, getStateOptions, saveBusinessDraft, submitBusiness } from "../api/businessInfoApi";


const ME = ["onboarding-me"];

export const useOnboardingSession = (enabled) =>
  useQuery({ queryKey: ME, queryFn: getOnboardingSession, enabled, retry: false });

export const useStateOptions = () =>
  useQuery({ queryKey: ["onboarding-states"], queryFn: getStateOptions });

export const useSaveDraft = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveBusinessDraft,
    meta: onboardingMeta,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME }),
  });
};

// Save the latest values, then submit. The new status from /me moves the seller on.
export const useSubmitBusiness = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values) => {
      await saveBusinessDraft(values);
      return submitBusiness();
    },
    meta: onboardingMeta,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME }),
  });
};

// Sellers sign in with an invitation, so the staff wording for 401 and 403 doesn't fit them
export const onboardingErrorMessage = (error, fallback) => {
  const { status, data } = error?.response ?? {};
  return [401, 403].includes(status) && data?.message ? data.message : errorMessage(error, fallback);
};

// For useMutation: the error toast uses the wording above
export const onboardingMeta = { errorMessage: onboardingErrorMessage };
