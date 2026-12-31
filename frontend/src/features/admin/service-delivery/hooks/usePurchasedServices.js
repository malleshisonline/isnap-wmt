import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { generateTasks, getPurchasedService, getPurchasedServices, previewTasks, setRegularEmployee } from "../api/purchasedServicesApi";

const KEY = "purchased-services";

export const usePurchasedServices = (params) =>
  useQuery({
    queryKey: [KEY, "list", params],
    queryFn: () => getPurchasedServices(params),
    placeholderData: keepPreviousData,
  });

export const usePurchasedService = (id) =>
  useQuery({ queryKey: [KEY, "detail", id], queryFn: () => getPurchasedService(id) });

// Not cached: the template may have changed since the last look
export const usePreview = (id, startDate) =>
  useQuery({
    queryKey: [KEY, "preview", id, startDate],
    queryFn: () => previewTasks(id, startDate),
    enabled: Boolean(startDate),
    gcTime: 0,
    retry: false,
  });

export const useGenerateTasks = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: generateTasks,
    // Also after an error: someone else may have generated the tasks a moment earlier
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [KEY] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
};

export const useSetRegularEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setRegularEmployee,
    onSettled: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
};
