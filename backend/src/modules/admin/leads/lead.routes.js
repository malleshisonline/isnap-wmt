import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import { requirePermission } from "../../../core/permissions.js";
import { createLead, deleteLead, getAllLeads, getLeadById, updateLead } from "./lead.controller.js";

const router = Router();

// Any staff role can use leads when its role grants the permission; the scope
// on req.scope limits which leads they see (own, department or all).
router.use(requireAuth);

router.post("/", requirePermission("leads.create"), createLead);
router.get("/", requirePermission("leads.view"), getAllLeads);
router.get("/:id", requirePermission("leads.view"), getLeadById);
router.patch("/:id", requirePermission("leads.edit"), updateLead);
router.delete("/:id", requirePermission("leads.delete"), deleteLead);

export default router;
