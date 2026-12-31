import { Router } from "express";
import * as controller from "./seller.controller.js";
import * as documents from "./seller.documents.controller.js";
import { uploadLogo } from "../../../middlewares/upload.middleware.js";
import {
  createSellerSchema,
  updateSellerSchema,
  updateSellerStatusSchema,
  listSellersQuerySchema,
  sellerIdParamSchema,
  sellerDocumentParamSchema,
} from "./seller.validation.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { requirePermission } from "../../../core/permissions.js";

const router = Router();

// Login is required; the role's sellers.* permission decides each action and its scope.
router.use(requireAuth);

// Team members hand over Won leads; only a manager (or Admin) creates the seller account.
router.post(
  "/",
  requireRole("ADMIN", "MANAGER"),
  requirePermission("sellers.create"),
  uploadLogo,
  validate(createSellerSchema),
  controller.createSeller,
);

router.get(
  "/",
  requirePermission("sellers.view"),
  validate(listSellersQuerySchema, "query"),
  controller.listSellers,
);

router.get(
  "/:id",
  requirePermission("sellers.view"),
  validate(sellerIdParamSchema, "params"),
  controller.getSeller,
);

// Staff see which documents are uploaded; only Admin can open them (they include ID proofs).
router.get(
  "/:id/documents",
  requirePermission("sellers.view"),
  validate(sellerIdParamSchema, "params"),
  documents.getDocuments,
);

router.get(
  "/:id/documents/bank-account",
  requireRole("ADMIN"),
  validate(sellerIdParamSchema, "params"),
  documents.getBankAccount,
);

router.get(
  "/:id/documents/:type/link",
  requireRole("ADMIN"),
  validate(sellerDocumentParamSchema, "params"),
  documents.getDocumentLink,
);

router.patch(
  "/:id",
  requirePermission("sellers.edit"),
  uploadLogo,
  validate(sellerIdParamSchema, "params"),
  validate(updateSellerSchema),
  controller.updateSeller,
);

router.patch(
  "/:id/status",
  requirePermission("sellers.edit"),
  validate(sellerIdParamSchema, "params"),
  validate(updateSellerStatusSchema),
  controller.updateSellerStatus,
);

router.delete(
  "/:id",
  requirePermission("sellers.delete"),
  validate(sellerIdParamSchema, "params"),
  controller.deleteSeller,
);

export default router;
