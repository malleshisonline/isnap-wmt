import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { downloadAgreement, getAgreement, sendSigningCode, signAgreement } from "../api/agreementApi";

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

export const useSignAgreement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signAgreement,
    // /me now says PAYMENT_PENDING, and the guard moves the seller on
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["onboarding-me"] }),
  });
};
