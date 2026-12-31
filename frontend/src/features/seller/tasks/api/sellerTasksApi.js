import { api } from "../../../../lib/axios";

const URL = "/seller-portal/tasks";

// { services, overall }
export const getServices = async () => (await api.get(URL)).data.data;

// params: page, limit and status (empty = all)
export const getServiceTasks = async (serviceId, { status, ...params }) =>
  (await api.get(`${URL}/${serviceId}`, { params: { ...params, ...(status && { status }) } })).data.data;
