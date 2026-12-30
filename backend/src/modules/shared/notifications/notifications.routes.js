import { Router } from "express";
import { z } from "zod";
import requireAuth from "../../../middlewares/requireAuth.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import * as service from "./notifications.service.js";

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  unread: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

// Every user has notifications, so login is enough; each query is limited to the user's own.
const router = Router();
router.use(requireAuth);

// The bell asks for this every 30 seconds. Dropping the session from the request stops
// express-session from extending it, so an open tab can't keep an idle user logged in.
router.get("/latest", async (req, res) => {
  req.session = null;
  res.json({ data: await service.listLatest(req.user.id) });
});

router.get("/", validate(listQuerySchema, "query"), async (req, res) => {
  res.json(await service.listNotifications(req.user.id, req.validated.query));
});

router.post("/read-all", async (req, res) => {
  await service.markAllRead(req.user.id);
  res.status(204).end();
});

router.post("/:id/read", async (req, res) => {
  await service.markRead(req.user.id, req.params.id);
  res.status(204).end();
});

export default router;
