import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { listDepartmentOptions } from "./departments/departments.controller.js";
import departmentsRoutes from "../teams/departments/departments.routes.js"
import employeesRoutes from "../teams/employees/employees.routes.js"



const router = Router();

// Each team route checks its own teams.* permission; see departments/employees routes.
router.use(requireAuth);

// id + name only, for pickers such as the lead form. Any staff account may read it
// (account type, not a permission: it is reference data, like master-data options).
router.get("/department-options", requireRole("ADMIN", "MANAGER", "EMPLOYEE"), listDepartmentOptions);

router.use("/departments", departmentsRoutes);
router.use("/employees", employeesRoutes);

export default router;