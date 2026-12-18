import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import departmentsRoutes from "../teams/departments/departments.routes.js"
import employeesRoutes from "../teams/employees/employees.routes.js"



const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.use("/departments", departmentsRoutes);
router.use("/employees", employeesRoutes);

export default router;