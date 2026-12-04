import { Router } from "express";
import {
  createSeller,
  deleteSeller,
  getAllSellers,
  getSeller,
  getSellerFormOptions,
  searchSellers,
  updateSeller,
} from "./adminSeller.controllers.js";
import {
  sellerCreateSchema,
  sellerSearchSchema,
  sellerUpdateSchema,
  validateSellerBody,
} from "./adminSelller.validation.js";
import { uploadSellerLogo, verifySellerLogo } from "./sellerLogo.js";
import validateBody from "../../../middlewares/validateBody.js";

const router = Router();

router.post(
  "/create",
  uploadSellerLogo,
  verifySellerLogo,
  validateSellerBody(sellerCreateSchema),
  createSeller,
);
router.post("/search", validateBody(sellerSearchSchema), searchSellers);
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
