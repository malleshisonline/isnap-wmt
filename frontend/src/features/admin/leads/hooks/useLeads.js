import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createLead, deleteLead, fetchWebsiteLeads, getLeads, updateLead,importLead } from "../api/leadsApi";
import { errorMessage } from "../../../../lib/errorMessage";
import { leadSavedMessage } from "../schemas/leadSchema";
import { toast } from "../../../../lib/toast";

export const useLeadsQuery = (params) =>
  useQuery({
    queryKey: ["leads", params],
    queryFn: () => getLeads(params),
    placeholderData: keepPreviousData,
  });

// onSaved lives here, not in the screen, so it runs even if the drawer was closed while saving
function useLeadMutation(mutationFn, onSaved) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (response, variables) => {
      onSaved?.(response, variables);
      return queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
  });
}

export const useCreateLead = () => useLeadMutation(createLead);
// Takes { id, payload, previous }: previous is the lead before the edit
export const useUpdateLead = () =>
  useLeadMutation(updateLead, (response, { previous }) =>
    toast.success(leadSavedMessage(previous, response.data)));
export const useDeleteLead = () => useLeadMutation(deleteLead);

export const useImportLeads = () => useLeadMutation(importLead)

export const useFetchWebsiteLeads = () => useLeadMutation(fetchWebsiteLeads);

export { errorMessage };
