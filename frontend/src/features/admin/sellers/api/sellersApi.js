import { api } from "../../../../lib/axios";

const URL = "/sellers";

// Name of the file field your upload middleware reads. Change if it differs.
export const LOGO_FIELD = "businessLogo";

const withoutEmpty = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

export const getSellers = async (params) => (await api.get(URL, { params: withoutEmpty(params) })).data;
export const getSeller = async (id) => (await api.get(`${URL}/${id}`)).data.seller;
export const getSellerDocuments = async (id) => (await api.get(`${URL}/${id}/documents`)).data.data;
export const getSellerDocumentLink = async (id, type) => (await api.get(`${URL}/${id}/documents/${type}/link`)).data.data;
export const getSellerBankAccount = async (id) => (await api.get(`${URL}/${id}/documents/bank-account`)).data.data;
export const createSeller = async (payload) => (await api.post("/seller-portal/create", payload)).data;
export const updateSeller = async ({ id, formData }) => (await api.patch(`${URL}/${id}`, formData)).data;
export const updateSellerStatus = async ({ id, accountStatus }) =>
  (await api.patch(`${URL}/${id}/status`, { accountStatus })).data;
export const deleteSeller = async (id) => (await api.delete(`${URL}/${id}`)).data;
export const resendInvitation = async (email) =>
  (await api.post("/seller-portal/onboarding/request-link", { email })).data;