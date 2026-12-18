import {
  getDepartments,
  getDepartment,
  editDepartment,
  deleteDepartment,
  createDepartment,
  getDepartmentOptions,
} from "../api/departmentsApi";
import {
  useQuery,
  keepPreviousData,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { getEmployeeDirectory } from "../../employees/api/employeesApi";

export const useDepartmentsQuery = (params) =>
  useQuery({
    queryKey: ["departments", params],
    queryFn: () => getDepartments(params),
    placeholderData: keepPreviousData,
  });

export const useDepartmentByIdQuery = (id) =>
  useQuery({
    queryKey: ["department", id],
    queryFn: () => getDepartment(id),
    enabled: !!id,
  });

const is = (person, designation) =>
  String(person.designation ?? "").toLowerCase() === designation;

const toDepartmentOptions = (people) => ({
  managers: people
    .filter((p) => is(p, "manager"))
    .map((p) => ({
      id: p.id,
      name: p.fullName,
      email: p.email,
      teamId: p.departmentId ?? null,
    })),
  employees: people
    .filter((p) => is(p, "employee") && !p.departmentId)
    .map((p) => ({ id: p.id, name: p.fullName, email: p.email })),
});
export const useDepartmentOptions = () =>
  useQuery({
    queryKey: ["employees", "directory"],
    queryFn: getEmployeeDirectory,
    select: toDepartmentOptions,
    staleTime: 60 * 1000,
  });

function useDepartmentMutation(mutationFn) {
  const queryclient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryclient.invalidateQueries({ queryKey: ["departments"] });
      queryclient.invalidateQueries({ queryKey: ["department"] });
      queryclient.invalidateQueries({ queryKey: ["teams"] }); // the lead form's team dropdown
      queryclient.invalidateQueries({ queryKey: ["employees"] })
    },
  });
}

export const useCreateDepartment = () =>
  useDepartmentMutation(createDepartment);
export const useEditDepartment = () => useDepartmentMutation(editDepartment);
export const useDeleteDepartment = () =>
  useDepartmentMutation(deleteDepartment);
