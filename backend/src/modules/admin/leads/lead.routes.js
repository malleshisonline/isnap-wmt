import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import {
  bulkCreateLeads,
  createLead,
  deleteLead,
  getAllLeads,
  getLeadById,
  updateLead,
} from "./lead.controller.js";
import { uploadLeadImport } from "./lead-import.middleware.js";


const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.post("/bulk", uploadLeadImport, bulkCreateLeads);
router.post("/", createLead);
router.get("/", getAllLeads);
router.get("/:id", getLeadById);
router.patch("/:id", updateLead);
router.delete("/:id", deleteLead);

export default router;