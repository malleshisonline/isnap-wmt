import * as leadService from "./lead.service.js";
import { getLeadSummary } from "./lead-summary.service.js";
import * as websiteLeadsService from "./website-leads.service.js";
import { parseLeadImportFile } from "./lead-import.js";
import { ApiError } from "../../../utils/ApiError.js";
import { getEffectivePermissions } from "../../../core/permissions.js";
import {
  addFollowUpSchema,
  assignLeadsSchema,
  createLeadBodySchema,
  updateLeadSchema,
  leadIdParamSchema,
  listLeadsQuerySchema,
} from "./lead.validation.js";

// Not needed on Express 5; on Express 4 wrap handlers with this
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// `access` = who is asking and with which scope (set by requirePermission).
const accessOf = (req) => ({ user: req.user, scope: req.scope });

// Saving a lead with an assignee needs leads.assign too, and that permission has its own scope.
const assignAccessOf = async (req, { assignedToId }) => {
  if (assignedToId === undefined) return null;
  const { permissions } = await getEffectivePermissions(req.user);
  const scope = permissions.get("leads.assign");
  if (!scope) throw new ApiError(403, "You do not have permission to assign leads.");
  return { user: req.user, scope };
};

export const createLead = asyncHandler(async (req, res) => {
  const data = createLeadBodySchema.parse(req.body);
  const lead = await leadService.createLead(data, accessOf(req), await assignAccessOf(req, data));
  res.status(201).json({ success: true, data: lead });
});

export const bulkCreateLeads = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'A CSV or XLSX file is required in the "file" field');

  const rows = await parseLeadImportFile(req.file);
  const result = await leadService.bulkCreateLeads(rows,accessOf(req));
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

export const fetchWebsiteLeads = asyncHandler(async (req, res) => {
  // Website leads have no owner or department yet, so only users who can see all leads may fetch them.
  if (req.scope !== "ALL") {
    throw new ApiError(403, "You do not have permission to access this resource.");
  }
  const data = await websiteLeadsService.syncWebsiteLeads(accessOf(req));
  res.set("Cache-Control", "no-store").json({ success: true, data });
});

export const getAllLeads =asyncHandler(async (req, res) => {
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
  const assignAccess = await assignAccessOf(req, data);
  res.json({ success: true, data: await leadService.updateLead(id, data, accessOf(req), assignAccess) });
});

export const getSummary = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getLeadSummary(accessOf(req)) });
});

export const listAssignees = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await leadService.listAssignees(accessOf(req)) });
});

export const assignLeads = asyncHandler(async (req, res) => {
  const data = assignLeadsSchema.parse(req.body);
  res.json({ success: true, data: await leadService.assignLeads(data, accessOf(req)) });
});

export const listFollowUps = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  res.json({ success: true, data: await leadService.listFollowUps(id, accessOf(req)) });
});

export const addFollowUp = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  const data = addFollowUpSchema.parse(req.body);
  res.status(201).json({ success: true, data: await leadService.addFollowUp(id, data, accessOf(req)) });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const { id } = leadIdParamSchema.parse(req.params);
  await leadService.deleteLead(id, accessOf(req));
  res.status(204).send();
});
