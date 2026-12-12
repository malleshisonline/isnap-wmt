import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { createLead, deleteLead, getAllLeads, getLeadById, updateLead } from "./lead.controller.js";


const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.post("/", createLead);
router.get("/", getAllLeads);
router.get("/:id", getLeadById);
router.patch("/:id", updateLead);
router.delete("/:id", deleteLead);

export default router;