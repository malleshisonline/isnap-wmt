import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getLeads } from "../../leads/api/leadsApi";
import * as api from "../api/sellersApi";

export const useSellersQuery = (params) =>
  useQuery({ queryKey: ["sellers", "list", params], queryFn: () => api.getSellers(params), placeholderData: keepPreviousData });

export const useSellerQuery = (id) =>
  useQuery({ queryKey: ["sellers", "detail", id], queryFn: () => api.getSeller(id) });

// Leads that can still be turned into a seller (not WON or LOST).
export const useConvertibleLeads = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: ["leads", "convertible"],
    queryFn: async () => {
      const { items } = await getLeads({ page: 1, limit: 100 });
      return items;
    },
    select: (leads) => leads.filter((l) => !["WON", "LOST"].includes(l.status)),
    enabled,
  });

// meta.pendingMessage is shown by <PendingToast /> while a slow save is running
function useSellerMutation(mutationFn, { alsoLeads = false, meta } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    meta,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sellers"] });
      if (alsoLeads) queryClient.invalidateQueries({ queryKey: ["leads"] }); // lead status changes
    },
  });
}

export const useCreateSeller = () =>
  useSellerMutation(api.createSeller, {
    alsoLeads: true,
    meta: { pendingMessage: "Creating seller and sending invitation email…" },
  });
export const useUpdateSeller = () => useSellerMutation(api.updateSeller);
export const useSellerStatus = () => useSellerMutation(api.updateSellerStatus);
export const useDeleteSeller = () => useSellerMutation(api.deleteSeller, { alsoLeads: true });
export const useResendInvitation = () =>
  useSellerMutation(api.resendInvitation, {
    meta: { pendingMessage: "Sending invitation email…" },
  });