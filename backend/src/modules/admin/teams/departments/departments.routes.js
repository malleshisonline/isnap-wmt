import { Router } from "express";
import { validate } from "../../../../middlewares/validate.middleware.js";
import { requirePermission } from "../../../../core/permissions.js";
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

// requireAuth runs in teams.routes.js; each action checks its teams.* permission here.
router.post("/", requirePermission("teams.create"), validate(createDepartmentSchema), createDepartment);
router.get("/", requirePermission("teams.view"), validate(listDepartmentsQuerySchema, "query"), getAllDepartments);
router.get("/:id", requirePermission("teams.view"), validate(departmentIdParamSchema, "params"), getDepartmentById);
router.patch(
    "/:id",
    requirePermission("teams.edit"),
    validate(departmentIdParamSchema, "params"),
    validate(updateDepartmentSchema),
    updateDepartment,
);
router.delete("/:id", requirePermission("teams.delete"), validate(departmentIdParamSchema, "params"), deleteDepartment);


export default router;