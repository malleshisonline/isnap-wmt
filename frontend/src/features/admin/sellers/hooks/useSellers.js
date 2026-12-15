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

function useSellerMutation(mutationFn, { alsoLeads = false } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sellers"] });
      if (alsoLeads) queryClient.invalidateQueries({ queryKey: ["leads"] }); // lead status changes
    },
  });
}

export const useCreateSeller = () => useSellerMutation(api.createSeller, { alsoLeads: true });
export const useUpdateSeller = () => useSellerMutation(api.updateSeller);
export const useSellerStatus = () => useSellerMutation(api.updateSellerStatus);
export const useDeleteSeller = () => useSellerMutation(api.deleteSeller, { alsoLeads: true });
export const useResendInvitation = () => useSellerMutation(api.resendInvitation);