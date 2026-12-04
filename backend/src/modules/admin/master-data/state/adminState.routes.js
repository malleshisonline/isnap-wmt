import { Router } from "express";
import validateBody from "../../../../middlewares/validateBody.js";
import {
  createState,
  deleteState,
  getAllStates,
  getState,
  searchStates,
  updateState,
} from "./adminState.controllers.js";
import {
  stateCreationSchema,
  stateSearchSchema,
  stateUpdateSchema,
} from "./adminState.validation.js";

const router = Router();

router.post("/create", validateBody(stateCreationSchema), createState);
router.post("/search", validateBody(stateSearchSchema), searchStates);
router.get("/", getAllStates);
router.get("/:id", getState);
router.patch("/:id", validateBody(stateUpdateSchema), updateState);
router.delete("/:id", deleteState);

export default router;
