import { api } from "../../../../../lib/axios";

const URL = "teams/departments";

//get all departments
export const getDepartments = async (params) =>
  (await api.get(URL, params)).data;
//get department by id
export const getDepartment = async (id) => {
  const data = (await api.get(`${URL}/${id}`)).data;
  return data.department ?? data;
};
//edit department by id
export const editDepartment = async ({ payload, id }) =>
  (await api.patch(`${URL}/${id}`, payload)).data;
//create department
export const createDepartment = async (payload) =>
  (await api.post(URL, payload)).data;
//delete department
export const deleteDepartment = async (id) =>
  (await api.delete(`${URL}/${id}`)).data;
export const getDepartmentOptions = async () => {
  const { managers, members } = (await api.get(`${URL}/options`)).data;
  return { managers, employees: members };
};
export const getDepartmentLookup = async () => {
  const { departments } = await getDepartments({ page: 1, limit: 100 });
  return departments.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
};
const toDepartment = (team) => ({
  ...team,
  employees: team.members ?? [],
  employeeCount: team._count?.members ?? team.members?.length ?? 0,
});