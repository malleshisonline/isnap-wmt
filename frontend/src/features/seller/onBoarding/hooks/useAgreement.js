import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { downloadAgreement, getAgreement, sendSigningCode, signAgreement, uploadSignedAgreement } from "../api/agreementApi";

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

export const useSendCode = () => useMutation({ mutationFn: sendSigningCode });
export const useDownloadAgreement = () => useMutation({ mutationFn: downloadAgreement });

// After signing, /me says PAYMENT_PENDING and the guard moves the seller on
export const useSignAgreement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signAgreement,
    onSuccess: async () => {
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["onboarding-me"] }),
  });
};
