import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../../lib/axios";

const errorMessage = (error) =>
  error?.response?.data?.message ?? "Something went wrong. Try again.";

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
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [queryKey] }),
      });
    },

    useStatus: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: ({ id, status }) => api.patch(`${url}/${id}/status`, { status }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [queryKey] }),
      });
    },
  };
};

export { errorMessage };

export const groupResource = createResource("service-groups", "service-groups");
export const marketplaceResource = createResource("marketplaces", "marketplaces");