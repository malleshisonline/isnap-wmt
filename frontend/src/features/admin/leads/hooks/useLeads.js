import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createLead, deleteLead, fetchWebsiteLeads, getLeads, updateLead,importLead } from "../api/leadsApi";

export const useLeadsQuery = (params) =>
  useQuery({
    queryKey: ["leads", params],
    queryFn: () => getLeads(params),
    placeholderData: keepPreviousData,
  });

function useLeadMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["leads"] }),
  });
}

export const useCreateLead = () => useLeadMutation(createLead);
export const useUpdateLead = () => useLeadMutation(updateLead);
export const useDeleteLead = () => useLeadMutation(deleteLead);

export const useImportLeads = () => useLeadMutation(importLead)

export const useFetchWebsiteLeads = () => useLeadMutation(fetchWebsiteLeads);

export const errorMessage = (error, fallback = "Something went wrong. Try agaiin.") =>
  error?.response?.data?.message ?? fallback;