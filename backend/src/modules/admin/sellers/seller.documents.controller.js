import * as documents from "../../seller/documents/documents.service.js";
import { getSellerById } from "./seller.service.js";

export const getDocuments = async (req, res) => {
  await getSellerById(req.params.id, { user: req.user, scope: req.scope }); // 404 when out of scope
  res.json({ data: await documents.getDocumentProgress(req.params.id) });
};

export const getDocumentLink = async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ data: await documents.getDocumentLink(req.params.id, req.params.type, req.user.id) });
};

export const getBankAccount = async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ data: await documents.getBankAccount(req.params.id, req.user.id) });
};
