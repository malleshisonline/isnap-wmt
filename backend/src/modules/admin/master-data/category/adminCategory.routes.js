import { Router } from "express";
import validateBody from "../../../../middlewares/validateBody.js";
import {
  createCategory,
  deleteCategory,
  getAllCategories,
  getCategory,
  searchCategories,
  updateCategory,
} from "./adminCategory.controllers.js";
import {
  categoryCreationSchema,
  categorySearchSchema,
  categoryUpdateSchema,
} from "./adminCategory.validation.js";

const router = Router();

router.post("/create", validateBody(categoryCreationSchema), createCategory);
router.post("/search", validateBody(categorySearchSchema), searchCategories);
router.get("/", getAllCategories);
router.get("/:id", getCategory);
router.patch("/:id", validateBody(categoryUpdateSchema), updateCategory);
router.delete("/:id", deleteCategory);

export default router;
