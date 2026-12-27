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

// Nothing is saved in WMT, so the leads list doesn't need a refresh.
export const useFetchWebsiteLeads = () => useMutation({ mutationFn: fetchWebsiteLeads });

export const errorMessage = (error, fallback = "Something went wrong. Try agaiin.") =>
  error?.response?.data?.message ?? fallback;