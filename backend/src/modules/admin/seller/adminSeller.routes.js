import { Router } from "express";
import {
  createSeller,
  deleteSeller,
  getAllSellers,
  getSeller,
  getSellerFormOptions,
  updateSeller,
} from "./adminSeller.controllers.js";
import {
  sellerCreateSchema,
  sellerUpdateSchema,
  validateSellerBody,
} from "./adminSelller.validation.js";
import { uploadSellerLogo, verifySellerLogo } from "./sellerLogo.js";

const router = Router();

router.post(
  "/create",
  uploadSellerLogo,
  verifySellerLogo,
  validateSellerBody(sellerCreateSchema),
  createSeller,
);
router.get("/options", getSellerFormOptions);
router.get("/", getAllSellers);
router.get("/:id", getSeller);
router.patch(
  "/:id",
  uploadSellerLogo,
  verifySellerLogo,
  validateSellerBody(sellerUpdateSchema),
  updateSeller,
);
router.delete("/:id", deleteSeller);

export default router;
