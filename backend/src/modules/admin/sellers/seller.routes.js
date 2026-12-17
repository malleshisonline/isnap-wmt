import { Router } from "express";
import * as controller from "./seller.controller.js";
import { uploadLogo } from "../../../middlewares/upload.middleware.js";
import {
  createSellerSchema,
  updateSellerSchema,
  updateSellerStatusSchema,
  listSellersQuerySchema,
  sellerIdParamSchema,
} from "./seller.validation.js";
import { validate } from "../../../middlewares/validate.middleware.js";

// import your auth / RBAC middleware here

const router = Router();

// router.use(authenticate, authorize("ADMIN"));

router.post(
  "/",
  uploadLogo,
  validate(createSellerSchema),
  controller.createSeller,
);

router.get(
  "/",
  validate(listSellersQuerySchema, "query"),
  controller.listSellers,
);

router.get(
  "/:id",
  validate(sellerIdParamSchema, "params"),
  controller.getSeller,
);

router.patch(
  "/:id",
  uploadLogo,
  validate(sellerIdParamSchema, "params"),
  validate(updateSellerSchema),
  controller.updateSeller,
);

router.patch(
  "/:id/status",
  validate(sellerIdParamSchema, "params"),
  validate(updateSellerStatusSchema),
  controller.updateSellerStatus,
);

router.delete(
  "/:id",
  validate(sellerIdParamSchema, "params"),
  controller.deleteSeller,
);

export default router;
