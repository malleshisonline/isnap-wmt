import { Router } from "express";
import validateBody from "../../../middlewares/validateBody.js";
import {
  createLead,
  deleteLead,
  getAllLeads,
  updateLead,
} from "./adminLead.controllers.js";
import {
  leadCreationSchema,
  leadUpdateSchema,
} from "./adminLead.validation.js";

const router = Router();

router.post("/create", validateBody(leadCreationSchema), createLead);
router.get("/", getAllLeads);
router.patch("/:id", validateBody(leadUpdateSchema), updateLead);
router.delete("/:id", deleteLead);

export default router;