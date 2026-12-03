import { Router } from "express";
import validateBody from "../../../middlewares/validateBody.js";
import { loginAdmin } from "./adminAuth.controller.js";
import { adminLoginSchema } from "./adminAuth.validation.js";

const router = Router();

router.post("/login", validateBody(adminLoginSchema), loginAdmin);

export default router;