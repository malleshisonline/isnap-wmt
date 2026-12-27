import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import { requirePermission } from "../../../core/permissions.js";
import {
  bulkCreateLeads,
  createLead,
  deleteLead,
  fetchWebsiteLeads,
  getAllLeads,
  getLeadById,
  updateLead,
} from "./lead.controller.js";
import { uploadLeadImport } from "./lead-import.middleware.js";

const router = Router();

// Any staff role can use leads when its role grants the permission; the scope
// on req.scope limits which leads they see (own, department or all).
router.use(requireAuth);

// Bulk import creates leads, so it needs the same permission as a single create.
router.post("/bulk", requirePermission("leads.create"), uploadLeadImport, bulkCreateLeads);
// POST, not GET: each call makes the website mark the returned leads as sent.
router.post("/website-fetch", requirePermission("leads.create"), fetchWebsiteLeads);
router.post("/", requirePermission("leads.create"), createLead);
router.get("/", requirePermission("leads.view"), getAllLeads);
router.get("/:id", requirePermission("leads.view"), getLeadById);
router.patch("/:id", requirePermission("leads.edit"), updateLead);
router.delete("/:id", requirePermission("leads.delete"), deleteLead);

export default router;
