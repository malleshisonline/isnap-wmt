import crypto from "crypto";
import { prisma } from "../config/db.js";

export const INVITATION_EXPIRY_HOURS = 24;

function generateInvitationToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createInvitedUser({
  name,
  email,
  role,
  profile,
  teamId,
}) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!["SELLER", "EMPLOYEE", "MANAGER"].includes(role)) {
    const error = new Error(
      "Only SELLER, EMPLOYEE, and MANAGER accounts can be created through this endpoint."
    );
    error.statusCode = 400;
    throw error;
  }

  // Employees and managers must be assigned to a team.
  if (
    (role === "EMPLOYEE" || role === "MANAGER") &&
    (typeof teamId !== "string" || !teamId.trim())
  ) {
    const error = new Error(
      "Team selection is required for employees and managers."
    );
    error.statusCode = 400;
    throw error;
  }

  if (role === "SELLER" && teamId != null) {
    const error = new Error(
      "Team assignment is not supported for seller accounts."
    );
    error.statusCode = 400;
    throw error;
  }

  const selectedTeamId = teamId?.trim() || null;

  const rawToken = generateInvitationToken();
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date(
    Date.now() + INVITATION_EXPIRY_HOURS * 60 * 60 * 1000
  );

  const user = await prisma.$transaction(async (tx) => {
    // Validate the team within the transaction.
    if (selectedTeamId) {
      const team = await tx.team.findUnique({
        where: { id: selectedTeamId },
        select: {
          id: true,
          managerProfileId: true,
        },
      });

      if (!team) {
        const error = new Error("The selected team does not exist.");
        error.statusCode = 400;
        throw error;
      }

      if (role === "MANAGER" && team.managerProfileId) {
        const error = new Error(
          "The selected team already has a manager."
        );
        error.statusCode = 409;
        throw error;
      }
    }

    // 1. Create the invited user.
    const createdUser = await tx.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: null,
        role,
        accountStatus: "INVITED",
      },
    });

    // 2. Create the role-specific profile.
    if (role === "SELLER") {
      await tx.sellerProfile.create({
        data: {
          userId: createdUser.id,
          businessName: profile.businessName,
          sellerName: profile.sellerName,
          mobileNumber: profile.mobileNumber,
          contactEmail: profile.contactEmail,
          spocName: profile.spocName,
          spocMobileNumber: profile.spocMobileNumber,
          state: profile.state,
          city: profile.city,
          gstNumber: profile.gstNumber,
          referredBy: profile.referredBy || null,
          address: profile.address || null,
          businessLogoUrl: profile.businessLogoUrl || null,
        },
      });
    }

    if (role === "EMPLOYEE") {
      const employee = await tx.employeeProfile.create({
        data: {
          userId: createdUser.id,
          employeeCode: profile.employeeCode || null,
          department: profile.department || null,
          designation: profile.designation || null,
          sellerId: profile.sellerId || null,
        },
      });

      // 3. Add the employee to the selected team.
      await tx.teamMember.create({
        data: {
          teamId: selectedTeamId,
          employeeProfileId: employee.id,
        },
      });
    }

    if (role === "MANAGER") {
      const manager = await tx.managerProfile.create({
        data: {
          userId: createdUser.id,
          managerCode: profile.managerCode || null,
          department: profile.department || null,
        },
      });

      // 3. Assign the new manager to the selected team.
      // Conditional update prevents assigning a manager to a team
      // that has already been assigned to another manager.
      const assignment = await tx.team.updateMany({
        where: {
          id: selectedTeamId,
          managerProfileId: null,
        },
        data: {
          managerProfileId: manager.id,
        },
      });

      if (assignment.count !== 1) {
        const error = new Error(
          "The selected team no longer exists or already has a manager."
        );
        error.statusCode = 409;
        throw error;
      }
    }

    // 4. Create the hashed invitation token.
    await tx.emailVerificationToken.create({
      data: {
        userId: createdUser.id,
        tokenHash,
        expiresAt,
      },
    });

    return createdUser;
  });

  return {
    user,
    rawToken,
  };
}

// Creates the user, profile, team assignment, and invitation token
// in one Prisma transaction.