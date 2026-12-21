import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createEmployee, deleteEmployee, editEmployee, getEmployee, getEmployees } from "../api/employeesApi";

export const useEmployeesQuery = (params) =>
  useQuery({
    queryKey: ["employees", "list", params],
    queryFn: () => getEmployees(params),
    placeholderData: keepPreviousData,
  });

export const useEmployeeByIdQuery = (id) =>
  useQuery({
    queryKey: ["employee", id],
    queryFn: () => getEmployee(id),
    enabled: !!id,
  });

// meta.pendingMessage is shown by <PendingToast /> while a slow save is running
function useEmployeeMutation(mutationFn, { meta } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    meta,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee"] });
      queryClient.invalidateQueries({ queryKey: ["departments"] }); // employee counts change
    },
  });
}

export const useCreateEmployee = () =>
  useEmployeeMutation(createEmployee, {
    meta: { pendingMessage: "Creating employee and sending invitation email…" },
  });
export const useEditEmployee = () => useEmployeeMutation(editEmployee);
export const useDeleteEmployee = () => useEmployeeMutation(deleteEmployee);