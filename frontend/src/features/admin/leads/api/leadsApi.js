// Replace this temporary in-memory store with the API calls when the backend URL is available.
// import { api } from "../../../../lib/axios";
// const URL = "/api/v1/leads";
// api.get(URL, { params });
// api.post(URL, payload);
// api.patch(`${URL}/${id}`, payload);
// api.delete(`${URL}/${id}`);

let leads = [];
let nextId = 1;

export const getLeads = async ({ search = "", status = "", page = 1, limit = 10 } = {}) => {
  const searchTerm = search.trim().toLowerCase();
  const filtered = leads.filter((lead) =>
    (!status || lead.status === status) &&
    (!searchTerm || `${lead.customerName} ${lead.customerMobile} ${lead.leadDetails}`.toLowerCase().includes(searchTerm))
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));

  return {
    leads: filtered.slice((page - 1) * limit, page * limit),
    pagination: { totalPages },
  };
};

export const createLead = async (payload) => {
  const lead = { ...payload, id: `local-${nextId++}`, team: null };
  leads = [lead, ...leads];
  return lead;
};

export const updateLead = async ({ id, payload }) => {
  const index = leads.findIndex((lead) => lead.id === id);
  if (index < 0) throw new Error("Lead not found.");

  leads = leads.map((lead) => lead.id === id ? { ...lead, ...payload } : lead);
  return leads[index];
};

export const deleteLead = async (id) => {
  const exists = leads.some((lead) => lead.id === id);
  if (!exists) throw new Error("Lead not found.");

  leads = leads.filter((lead) => lead.id !== id);
};