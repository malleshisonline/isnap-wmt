import * as leadService from "./lead.service.js";
import {
  createLeadSchema,
  updateLeadSchema,
  leadIdParamSchema,
  listLeadsQuerySchema,
} from "./lead.validation.js";

// Not needed on Express 5; on Express 4 wrap handlers with this
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// `access` = who is asking and with which scope (set by requirePermission).
const accessOf = (req) => ({ user: req.user, scope: req.scope });

export const createLead = asyncHandler(async (req, res) => {
  const data = createLeadSchema.parse(req.body);
  const lead = await leadService.createLead(data, accessOf(req));
  res.status(201).json({ success: true, data: lead });
});

export const getAllLeads = asyncHandler(async (req, res) => {
  const query = listLeadsQuerySchema.parse(req.query);
  const result = await leadService.getAllLeads(query, accessOf(req));
  res.json({ success: true, ...result });
});

export const getLeadById = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  res.json({ success: true, data: await leadService.getLeadById(id, accessOf(req)) });
});

export const updateLead = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  const data = updateLeadSchema.parse(req.body);
  res.json({ success: true, data: await leadService.updateLead(id, data, accessOf(req)) });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  await leadService.deleteLead(id, accessOf(req));
  res.status(204).send();
});
