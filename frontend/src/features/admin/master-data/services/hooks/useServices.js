import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshCatalogue } from "../../catalogue-shared/resource";
import {
  createService, getService, getServices, previewServicePrice, savePlan,
  saveServiceMarketplaces, updatePlanStatus, updateService, updateServiceStatus,
} from "../api/servicesApi";

export const useServiceOptions = (params) =>
  useQuery({
    queryKey: ["services", params],
    queryFn: () => getServices(params),
    placeholderData: keepPreviousData,
  });

export const useService = (id) =>
  useQuery({
    queryKey: ["services", "detail", id],
    queryFn: () => getService(id),
  });

function useServiceMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => refreshCatalogue(queryClient),
  });
}

export const useCreateService = () => useServiceMutation(createService);
export const useUpdateService = () => useServiceMutation(updateService);
export const useServiceStatus = () => useServiceMutation(updateServiceStatus);
export const useSaveMarketplaces = () => useServiceMutation(saveServiceMarketplaces);
export const useSavePlan = () => useServiceMutation(savePlan);
export const usePlanStatus = () => useServiceMutation(updatePlanStatus);

// Only calculates a price, so nothing needs refreshing
export const usePricePreview = () => useMutation({ mutationFn: previewServicePrice });

export { errorMessage as serviceErrorMessage } from "../../../../../lib/errorMessage";
