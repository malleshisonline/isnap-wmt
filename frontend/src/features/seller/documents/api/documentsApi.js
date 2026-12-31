import { api } from "../../../../lib/axios";

const URL = "/seller-portal/documents";

export const getDocuments = async () => (await api.get(URL)).data.data;

export const uploadDocument = async ({ type, file, proofKind }) => {
  const form = new FormData();
  // Text first: the server reads the fields in order
  if (proofKind) form.append("proofKind", proofKind);
  form.append("file", file);
  return (await api.post(`${URL}/${type}`, form)).data.data;
};

export const saveBankAccount = async ({ holderName, accountNumber, ifsc }) =>
  (await api.put(`${URL}/bank-account`, { holderName, accountNumber, ifsc })).data.data;
