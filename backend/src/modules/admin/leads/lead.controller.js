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

export const createLead = asyncHandler(async (req, res) => {
  const data = createLeadSchema.parse(req.body);
  const lead = await leadService.createLead(data, req.user.id); // see note below
  res.status(201).json({ success: true, data: lead });
});

export const getAllLeads = asyncHandler(async (req, res) => {
  const query = listLeadsQuerySchema.parse(req.query);
  const result = await leadService.getAllLeads(query);
  res.json({ success: true, ...result });
});

export const getLeadById = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  res.json({ success: true, data: await leadService.getLeadById(id) });
});

export const updateLead = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  const data = updateLeadSchema.parse(req.body);
  res.json({ success: true, data: await leadService.updateLead(id, data) });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  await leadService.deleteLead(id);
  res.status(204).send();
});
