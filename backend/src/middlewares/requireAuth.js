import { prisma } from "../config/db.js";

const requireAuth = async (req, res, next) => {
  try {
    if (!req.session?.userId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: {
        id: true,
        role: true,
        accountStatus: true,
        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      user.accountStatus !== "ACTIVE" ||
      !user.emailVerifiedAt
    ) {
      return req.session.destroy(() => {
        res.status(401).json({
          message: "Your session is no longer valid. Please log in again.",
        });
      });
    }

    // Trust the current database role, not a client-supplied value.
    req.user = user;
    req.session.role = user.role;

    next();
  } catch (error) {
    next(error);
  }
};

export default requireAuth;