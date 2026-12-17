import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createState, deleteState, getStates, updateState } from "../api/statesApi";

export const useStatesQuery = (params) =>
  useQuery({
    queryKey: ["states", params],
    queryFn: () => getStates(params),
    placeholderData: keepPreviousData,
  });

function useStateMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["states"] }),
  });
}

export const useCreateState = () => useStateMutation(createState);
export const useUpdateState = () => useStateMutation(updateState);
export const useDeleteState = () => useStateMutation(deleteState);

export const stateErrorMessage = (error, fallback = "Something went wrong. Try again.") =>
  error?.response?.data?.message ?? fallback;
