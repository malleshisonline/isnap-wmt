import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { uploadSingleFileOf } from "../../admin/uploads/uploads.middleware.js";
import * as service from "./documents.service.js";
import { bankAccountSchema, documentTypeSchema } from "./documents.validation.js";

// Room for all five files plus corrections
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
const router = Router();

router.use(requireAuth, requireRole("SELLER"));

router.get("/", async (req, res) => {
  res.json({ data: await service.getOwnDocuments(req.user.id) });
});

router.put("/bank-account", limiter, validate(bankAccountSchema), async (req, res) => {
  res.json({ data: await service.saveBankAccount(req.user.id, req.validated.body) });
});

router.post(
  "/:type",
  limiter,
  validate(documentTypeSchema, "params"),
  // Checked before the file is read into memory
  async (req, res, next) => {
    await service.assertCanUpload(req.user.id);
    next();
  },
  uploadSingleFileOf("seller-document"),
  async (req, res) => {
    const data = await service.uploadDocument(req.user.id, req.validated.params.type, req.body?.proofKind, req.file);
    res.status(201).json({ data });
  },
);

export default router;
