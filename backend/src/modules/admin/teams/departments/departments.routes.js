import { Router } from "express";
import { validate } from "../../../../middlewares/validate.middleware.js";
import requireAuth from "../../../../middlewares/requireAuth.js";
import requireRole from "../../../../middlewares/requireRole.js";
import {
    createDepartment,
    getAllDepartments,
    getDepartmentById,
    updateDepartment,
    deleteDepartment,
} from "./departments.controller.js";
import {
    createDepartmentSchema,
    departmentIdParamSchema,
    listDepartmentsQuerySchema,
    updateDepartmentSchema,
} from "./departments.validation.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.post("/", validate(createDepartmentSchema), createDepartment);
router.get("/", validate(listDepartmentsQuerySchema, "query"), getAllDepartments);
router.get("/:id", validate(departmentIdParamSchema, "params"), getDepartmentById);
router.patch(
    "/:id",
    validate(departmentIdParamSchema, "params"),
    validate(updateDepartmentSchema),
    updateDepartment,
);
router.delete("/:id", validate(departmentIdParamSchema, "params"), deleteDepartment);


export default router;