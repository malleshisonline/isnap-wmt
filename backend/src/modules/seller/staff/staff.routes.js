import { prisma } from "../../../config/db.js"; // adjust to your path
import { Router } from "express";
import { createSellerHandler } from "./staff.controller.js";

const staffRouter = Router();

async function requireStaff(req, res, next) {
    try {
        const id = req.session?.userId;
        const user = id && (await prisma.user.findUnique({ where: { id } }));
        if (!user || user.accountStatus !== "ACTIVE") return res.status(401).json({ message: "Please log in" });
        if (!["ADMIN", "MANAGER"].includes(user.role)) return res.status(403).json({ message: "Not allowed" });
        req.user = user;
        next();
    } catch (err) {
        next(err);
    }
}

staffRouter.use(requireStaff);

staffRouter.post("/", createSellerHandler);

export default staffRouter;