import { api } from "../../../../lib/axios";

const URL = "/seller-portal/products";

// Every call except the file link answers with { canSubmit, items }
export const getProducts = async () => (await api.get(URL)).data.data;

export const submitProductFile = async ({ file, note }) => {
  const form = new FormData();
  // Text first: the server reads the fields in order
  if (note) form.append("note", note);
  form.append("file", file);
  return (await api.post(`${URL}/file`, form)).data.data;
};

export const submitProductLink = async ({ url, note }) =>
  (await api.post(`${URL}/link`, { url, note: note || null })).data.data;

export const removeProduct = async (id) => (await api.delete(`${URL}/${id}`)).data.data;

export const getProductFileLink = async (id) => (await api.get(`${URL}/${id}/link`)).data.data;
