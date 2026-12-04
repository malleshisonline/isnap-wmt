import { Router } from "express";
import validateBody from "../../../../middlewares/validateBody.js";
import {
  createService,
  deleteService,
  getAllServices,
  getService,
  searchServices,
  updateService,
} from "./adminService.controllers.js";
import {
  serviceCreationSchema,
  serviceSearchSchema,
  serviceUpdateSchema,
} from "./adminService.validation.js";

const router = Router();

router.post("/create", validateBody(serviceCreationSchema), createService);
router.post("/search", validateBody(serviceSearchSchema), searchServices);
router.get("/", getAllServices);
router.get("/:id", getService);
router.patch("/:id", validateBody(serviceUpdateSchema), updateService);
router.delete("/:id", deleteService);

export default router;
