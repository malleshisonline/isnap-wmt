import crypto from "crypto";
import { prisma } from "../../../config/db.js";
import { env } from "../../../config/env.js";
import {
  createInvitedUser,
  hashToken,
  INVITATION_EXPIRY_HOURS,
} from "../../../services/user.service.js";
import sendInvitationEmail from "../../../services/email.service.js";

const buildInvitationUrl = (token) => {
  const invitationUrl = new URL("/accept-invitation", env.clientUrl);
  invitationUrl.searchParams.set("token", token);
  return invitationUrl.toString();
};

export const createUser = async (req, res, next) => {
  try {
    const { name, email, role, profile, departmentId } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !["SELLER", "EMPLOYEE", "MANAGER"].includes(role) ||
      !profile ||
      typeof profile !== "object" ||
      Array.isArray(profile)
    ) {
      return res.status(400).json({
        message: "Valid name, email, role, and profile are required.",
      });
    }

    const requiredFields = {
      SELLER: [
        "businessName",
        "sellerName",
        "mobileNumber",
        "contactEmail",
        "spocName",
        "spocMobileNumber",
        "state",
        "city",
        "gstNumber",
      ],
      EMPLOYEE: [],
      MANAGER: [],
    }[role];

    for (const field of requiredFields) {
      if (typeof profile[field] !== "string" || !profile[field].trim()) {
        return res.status(400).json({
          message: `The profile field '${field}' is required.`,
        });
      }
    }

    if (
      profile.contactEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.contactEmail.trim())
    ) {
      return res.status(400).json({
        message: "A valid business contact email is required.",
      });
    }

    if (
      role === "EMPLOYEE" &&
      profile.sellerId &&
      !(await prisma.sellerProfile.findUnique({
        where: { id: profile.sellerId },
        select: { id: true },
      }))
    ) {
      return res.status(400).json({
        message: "The selected seller does not exist.",
      });
    }
    let selectedDepartmentId = null;

    if (role === "EMPLOYEE" || role === "MANAGER") {
      if (typeof departmentId !== "string" || !departmentId.trim()) {
        return res.status(400).json({
          message: "Department selection is required for employees and managers.",
        });
      }

      selectedDepartmentId = departmentId.trim();

      const department = await prisma.department.findUnique({
        where: { id: selectedDepartmentId },
        select: {
          id: true,
          managerId: true,
        },
      });

      if (!department) {
        return res.status(400).json({
          message: "The selected department does not exist.",
        });
      }

      if (role === "MANAGER" && department.managerId) {
        return res.status(409).json({
          message: "The selected department already has a manager.",
        });
      }
    }

    if (role === "SELLER" && departmentId !== undefined && departmentId !== null) {
      return res.status(400).json({
        message: "Department selection is not supported for seller accounts.",
      });
    }

    const { user, rawToken } = await createInvitedUser({
      name,
      email,
      role,
      profile,
      departmentId: selectedDepartmentId,
    });

    let invitationEmailSent = false;

    try {
      await sendInvitationEmail({
        email: user.email,
        name: user.name,
        invitationUrl: buildInvitationUrl(rawToken),
      });

      invitationEmailSent = true;
    } catch (emailError) {
      // The account still exists; an admin can resend the invitation.
      console.error("Invitation email failed:", emailError.message);
    }

    return res.status(201).json({
      message: invitationEmailSent
        ? "User created. Invitation email sent."
        : "User created, but the invitation email could not be sent. Resend it after fixing the email configuration.",
      invitationEmailSent,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message:
          "A user with this email or unique profile identifier already exists.",
      });
    }

    next(error);
  }
};

export const activateUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        accountStatus: true,
        emailVerifiedAt: true,
        passwordHash: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (!["SELLER", "EMPLOYEE", "MANAGER"].includes(user.role)) {
      return res.status(400).json({
        message:
          "This endpoint only activates seller, employee, or manager accounts.",
      });
    }

    if (!user.emailVerifiedAt || !user.passwordHash) {
      return res.status(409).json({
        message: "The user must verify their email and set a password first.",
      });
    }

    if (user.accountStatus === "SUSPENDED") {
      return res.status(409).json({
        message: "A suspended account must be reviewed before activation.",
      });
    }

    const updated = await prisma.user.updateMany({
      where: {
        id,
        accountStatus: "INVITED",
        emailVerifiedAt: { not: null },
        passwordHash: { not: null },
      },
      data: { accountStatus: "ACTIVE" },
    });

    if (updated.count === 0) {
      return res.status(409).json({
        message: "The account status has changed. Refresh and try again.",
      });
    }

    return res.json({
      message: "Account activated successfully.",
      userId: id,
      accountStatus: "ACTIVE",
    });
  } catch (error) {
    next(error);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountStatus: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });

    res.json({ users });
  } catch (error) {
    next(error);
  }
};

export const resendInvitation = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountStatus: true,
        emailVerifiedAt: true,
        passwordHash: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (
      user.accountStatus !== "INVITED" ||
      user.emailVerifiedAt ||
      user.passwordHash
    ) {
      return res.status(409).json({
        message: "This account is not awaiting invitation acceptance.",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(
            now.getTime() + INVITATION_EXPIRY_HOURS * 60 * 60 * 1000,
          ),
        },
      });
    });

    try {
      await sendInvitationEmail({
        email: user.email,
        name: user.name,
        invitationUrl: buildInvitationUrl(rawToken),
      });
    } catch (emailError) {
      console.error("Resend invitation failed:", emailError.message);

      return res.status(502).json({
        message: "Could not send the invitation. Try resending it again.",
      });
    }

    return res.json({ message: "Invitation email sent successfully." });
  } catch (error) {
    next(error);
  }
};

// This endpoint accepts the common user fields and a profile object based on the selected role.
