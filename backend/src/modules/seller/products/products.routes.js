import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requirePermission } from "../../../core/permissions.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { uploadSingleFileOf } from "../../admin/uploads/uploads.middleware.js";
import * as service from "./products.service.js";
import { productFileSchema, productLinkSchema } from "./products.validation.js";

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
const router = Router();
const canSubmit = requirePermission("catalog.create");

router.use(requireAuth, requireRole("SELLER"), requirePermission("catalog.view"));

router.get("/", async (req, res) => {
  res.json({ data: await service.getOwnProducts(req.user.id) });
});

router.post("/link", canSubmit, limiter, validate(productLinkSchema), async (req, res) => {
  res.status(201).json({ data: await service.submitLink(req.user.id, req.validated.body) });
});

router.post(
  "/file",
  canSubmit,
  limiter,
  // Checked before the file is read into memory
  async (req, res, next) => {
    await service.assertCanSubmit(req.user.id);
    next();
  },
  uploadSingleFileOf("product-file"),
  validate(productFileSchema),
  async (req, res) => {
    res.status(201).json({ data: await service.submitFile(req.user.id, req.file, req.validated.body) });
  },
);

router.get("/:id/link", async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ data: await service.getFileLink(req.user.id, req.params.id, req.user.id) });
});

router.delete("/:id", canSubmit, async (req, res) => {
  res.json({ data: await service.removeSubmission(req.user.id, req.params.id) });
});

export default router;
