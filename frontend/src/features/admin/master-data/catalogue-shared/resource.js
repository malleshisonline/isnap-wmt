import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../../lib/axios";
import { errorMessage } from "../../../../lib/errorMessage";

// These lists show each other's names, counts and statuses, so they are refreshed together
const CATALOGUE_KEYS = ["service-groups", "segments", "marketplaces", "services"];

export const refreshCatalogue = (queryClient) =>
  Promise.all(CATALOGUE_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

const createResource = (path, queryKey) => {
  const url = `/master-data/${path}`;

  return {
    useList: (params) =>
      useQuery({
        queryKey: [queryKey, params],
        queryFn: async () => (await api.get(url, { params })).data,
      }),

    useOptions: () =>
      useQuery({
        queryKey: [queryKey, "options"],
        queryFn: async () => (await api.get(`${url}/options`)).data,
      }),

    useSave: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: ({ id, payload }) =>
          id ? api.patch(`${url}/${id}`, payload) : api.post(url, payload),
        onSuccess: () => refreshCatalogue(queryClient),
      });
    },

    useStatus: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: ({ id, status }) => api.patch(`${url}/${id}/status`, { status }),
        onSuccess: () => refreshCatalogue(queryClient),
      });
    },

    useDelete: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: (id) => api.delete(`${url}/${id}`),
        onSuccess: () => refreshCatalogue(queryClient),
      });
    },
  };
};

export { errorMessage };

export const groupResource = createResource("service-groups", "service-groups");
export const marketplaceResource = createResource("marketplaces", "marketplaces");
export const segmentResource = createResource("segments", "segments");
