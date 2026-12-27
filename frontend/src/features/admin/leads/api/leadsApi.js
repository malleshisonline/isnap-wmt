import { api } from "../../../../lib/axios";

const URL = "/leads";
// Drops empty filters so the backend doesn't receive "status=" or "search=".
const withoutEmpty = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );

export const getLeads = async (params) =>
  (await api.get(URL, { params: withoutEmpty(params) })).data;
export const createLead = async (payload) => (await api.post(URL, payload)).data;
export const updateLead = async ({ id, payload }) => (await api.patch(`${URL}/${id}`, payload)).data;
export const deleteLead = async (id) => (await api.delete(`${URL}/${id}`)).data;

// Goes through our backend, which holds the website's API key.
export const fetchWebsiteLeads = async () => (await api.post(`${URL}/website-fetch`)).data;

export const importLead =async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return (await api.post(`${URL}/bulk`, formData)).data;
};