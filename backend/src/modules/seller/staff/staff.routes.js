import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import { requirePermission } from "../../../core/permissions.js";
import { createSellerHandler } from "./staff.controller.js";

const staffRouter = Router();

staffRouter.use(requireAuth, requirePermission("sellers.create"));

staffRouter.post("/", createSellerHandler);

export default staffRouter;