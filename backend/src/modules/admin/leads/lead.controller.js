import * as leadService from "./lead.service.js";
import { parseLeadImportFile } from "./lead-import.js";
import { ApiError } from "../../../utils/ApiError.js";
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

export const bulkCreateLeads = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'A CSV or XLSX file is required in the "file" field');

  const rows = await parseLeadImportFile(req.file);
  const result = await leadService.bulkCreateLeads(rows,req.user.id);
  if(result.failedCount > 0) {
    return res.status(409).json({
      success: false,
      message: "Lead import failed.",
      data: result
    });
  }
  res.status(result.failedCount === 0 && 201).json({
    success: true,
    message: "Lead import completed",
    data: result,
  });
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
