import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { downloadAgreement, getAgreement, sendSigningCode, signAgreement, uploadSignedAgreement } from "../api/agreementApi";
import { onboardingMeta } from "./useBusinessInfo";
import { toast } from "../../../../lib/toast";

export const useAgreement = () =>
  useQuery({
    queryKey: ["onboarding-agreement"],
    queryFn: getAgreement,
    retry: false,
    gcTime: 0,
    // the text must not change while the seller is reading it
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const useSendCode = () => useMutation({ mutationFn: sendSigningCode, meta: onboardingMeta });
export const useDownloadAgreement = () => useMutation({
  mutationFn: downloadAgreement,
  meta: { ...onboardingMeta, errorFallback: "Couldn't download the PDF." },
});

// After signing, /me says PAYMENT_PENDING and the guard moves the seller on
export const useSignAgreement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signAgreement,
    meta: onboardingMeta,
    onSuccess: async () => {
      toast.success("Agreement signed.");
      // The seller gets their copy at once. If this fails they can download it on the next page.
      await downloadAgreement().catch(() => {});
      return queryClient.invalidateQueries({ queryKey: ["onboarding-me"] });
    },
  });
};

export const useUploadSignedAgreement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadSignedAgreement,
    meta: onboardingMeta,
    onSuccess: () => {
      toast.success("Signed agreement uploaded.");
      return queryClient.invalidateQueries({ queryKey: ["onboarding-me"] });
    },
  });
};
