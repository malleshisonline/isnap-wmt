import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getOnboardingSession, saveBusinessDraft, submitBusiness } from "../api/businessInfoApi";


const ME = ["onboarding-me"];

export const useOnboardingSession = (enabled) =>
  useQuery({ queryKey: ME, queryFn: getOnboardingSession, enabled, retry: false });

export const useSaveDraft = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveBusinessDraft,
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME }),
  });
};

export const onboardingErrorMessage = (error) =>
  error?.response?.data?.message ?? "Something went wrong. Try again.";
