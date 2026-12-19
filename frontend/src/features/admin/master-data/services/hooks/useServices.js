import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createService, getServices, getDepartments, updateService } from "../api/servicesApi";

export const useServiceOptions = (params) =>
  useQuery({
    queryKey: ["services", params],
    queryFn: () => getServices(params),
    placeholderData: keepPreviousData,
  });

export const useDepartmentsQuery = () =>
  useQuery({
    queryKey: ["departments"],
    queryFn: getDepartments,
  });

function useServiceMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services"] }),
  });
}

export const useCreateService = () => useServiceMutation(createService);
export const useUpdateService = () => useServiceMutation(updateService);

export const serviceErrorMessage = (error, fallback = "Something went wrong. Try again.") =>
  error?.response?.data?.message ?? fallback;
