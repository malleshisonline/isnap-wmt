import { api } from "../../../../../lib/axios";

const URL = "/teams/employees";

const withoutEmpty = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

// The list mixes managers and employees; each has a designation.
const listOf = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  return data.employees ?? [];
};

const toEmployee = (e) => ({
  ...e,
  fullName: e.fullName ?? e.name ?? e.user?.name ?? "",
  email: e.email ?? e.user?.email ?? "",
  departmentId: e.departmentId ?? e.department?.id ?? null,
  departmentName: e.department?.name ?? e.departmentName ?? null,
  accountStatus: e.accountStatus ?? e.status,
});

export const getEmployees = async (params) => {
  const data = (await api.get(URL, { params: withoutEmpty(params) })).data;
  console.log(data.data)
  return { employees: listOf(data.data).map(toEmployee), pagination: data.pagination ?? null };
};

export const getEmployee = async (id) => {
  const data = (await api.get(`${URL}/${id}`)).data;
  return toEmployee(data.employee ?? data.data ?? data);
};

export const createEmployee = async (payload) => {
  console.log("createEmployee payload", payload);
  (await api.post(URL, payload)).data;
}
export const editEmployee = async ({ id, payload }) => (await api.patch(`${URL}/${id}`, payload)).data;
export const deleteEmployee = async (id) => (await api.delete(`${URL}/${id}`)).data;

// Everyone, for the manager and employee dropdowns in the department form.
export const getEmployeeDirectory = async () => (await getEmployees({ limit: 100 })).employees;