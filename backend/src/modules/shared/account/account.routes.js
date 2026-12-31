import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import requireAuth from "../../../middlewares/requireAuth.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import ApiError from "../../../utils/ApiError.js";
import { uploadSingleFileOf } from "../../admin/uploads/uploads.middleware.js";
import * as service from "./account.service.js";
import { changePasswordSchema, PROFILE_SCHEMAS } from "./account.validation.js";

// Per user: people in one office share an IP address
const limitPerUser = (limit) => rateLimit({ windowMs: 15 * 60 * 1000, limit, keyGenerator: (req) => req.user.id });

// Everyone has an account, so login is enough. Every route works only on req.user, never on an id from the client.
const router = Router();
router.use(requireAuth);

router.get("/profile", async (req, res) => {
  res.json({ data: await service.getProfile(req.user.id) });
});

router.patch(
  "/profile",
  (req, res, next) => validate(PROFILE_SCHEMAS[req.user.role])(req, res, next),
  async (req, res) => {
    res.json({ data: await service.updateProfile(req.user, req.validated.body) });
  },
);

router.put(
  "/photo",
  limitPerUser(20),
  (req, res, next) => {
    const type = service.photoUploadType(req.user.role);
    if (!type) throw new ApiError(409, "Admin accounts have no profile photo");
    uploadSingleFileOf(type)(req, res, next);
  },
  async (req, res) => {
    if (!req.file) throw new ApiError(400, "Choose a photo to upload");
    res.json({ data: await service.savePhoto(req.user, req.file) });
  },
);

router.delete("/photo", async (req, res) => {
  res.json({ data: await service.savePhoto(req.user, null) });
});

router.post("/change-password", limitPerUser(10), validate(changePasswordSchema), async (req, res) => {
  await service.changePassword(req.user.id, req.sessionID, req.validated.body);
  res.status(204).end();
});

export default router;
