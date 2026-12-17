
import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db.js";
import { hashToken } from "../../../services/user.service.js";

export const verifyInvitation = async (req, res, next) => {
  try {
    const token = req.query.token;

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({
        valid: false,
        message: "Invalid invitation link.",
      });
    }

    const invitation = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            role: true,
            accountStatus: true,
            emailVerifiedAt: true,
            passwordHash: true,
          },
        },
      },
    });

    if (
      !invitation ||
      invitation.usedAt ||
      invitation.expiresAt <= new Date() ||
      invitation.user.accountStatus !== "INVITED" ||
      invitation.user.emailVerifiedAt ||
      invitation.user.passwordHash
    ) {
      return res.status(400).json({
        valid: false,
        message: "This invitation is invalid, expired, or already used.",
      });
    }

    return res.json({
      valid: true,
      user: {
        name: invitation.user.name,
        email: invitation.user.email,
        role: invitation.user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const acceptInvitation = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "A valid invitation token and password are required.",
      });
    }

    // Example password policy: at least 12 characters.
    if (password.length < 12 || password.length > 128) {
      return res.status(400).json({
        message: "Password must be between 12 and 128 characters.",
      });
    }

    const tokenHash = hashToken(token);

    const invitation = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !invitation ||
      invitation.usedAt ||
      invitation.expiresAt <= new Date() ||
      invitation.user.accountStatus !== "INVITED" ||
      invitation.user.emailVerifiedAt ||
      invitation.user.passwordHash
    ) {
      return res.status(400).json({
        message: "This invitation is invalid, expired, or already used.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      // Atomically claim the one-time token.
      const claimed = await tx.emailVerificationToken.updateMany({
        where: {
          id: invitation.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        const error = new Error("Invitation has expired or was already used.");
        error.statusCode = 400;
        throw error;
      }

      const updatedUser = await tx.user.updateMany({
        where: {
          id: invitation.userId,
          accountStatus: "INVITED",
          emailVerifiedAt: null,
          passwordHash: null,
        },
        data: {
          passwordHash,
          emailVerifiedAt: now,
          accountStatus: "ACTIVE",
        },
      });

      if (updatedUser.count !== 1) {
        const error = new Error("Account has already been configured.");
        error.statusCode = 409;
        throw error;
      }

      if (updatedUser.count !== 1) {
        const error = new Error("Account has already been configured.");
        error.statusCode = 409;
        throw error;
      }
    });

    return res.json({

      message: "Email verified successfully. Your account is now active. You can log in.",
      accountStatus: "ACTIVE"
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    next(error);
  }
};

