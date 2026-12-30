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

export const getLeadSummary = async () => (await api.get(`${URL}/summary`)).data.data;
export const getAssignees = async () => (await api.get(`${URL}/assignees`)).data.data;
export const assignLeads = async (payload) => (await api.post(`${URL}/assign`, payload)).data;
export const getFollowUps = async (id) => (await api.get(`${URL}/${id}/follow-ups`)).data.data;
export const addFollowUp = async ({ id, payload }) => (await api.post(`${URL}/${id}/follow-ups`, payload)).data;

// Goes through our backend, which holds the website's API key.
export const fetchWebsiteLeads = async () => (await api.post(`${URL}/website-fetch`)).data;

export const importLead =async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return (await api.post(`${URL}/bulk`, formData)).data;
};