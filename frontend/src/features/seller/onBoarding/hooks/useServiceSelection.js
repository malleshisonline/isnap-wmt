import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCatalog, saveServices } from "../api/servicesApi";

export const useCatalog = () =>
  useQuery({ queryKey: ["onboarding-catalog"], queryFn: getCatalog });

export const useSaveServices = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveServices,
    // the new status from /me moves the seller to the contract step
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["onboarding-me"] }),
  });
};
