import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getServices, saveServices } from "../api/servicesApi";

export const useServices = () =>
  useQuery({ queryKey: ["onboarding-services"], queryFn: getServices });

export const useSaveServices = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveServices,
    // the new status from /me moves the seller to the contract step
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["onboarding-me"] }),
  });
};
