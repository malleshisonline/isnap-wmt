import crypto from "crypto";
import { prisma } from "../config/db.js";
import { env } from "../config/env.js";

export const INVITATION_EXPIRY_HOURS = 24;

// The one place that builds the "set your password" link, for sellers and staff alike.
// env.clientUrl is the parsed origin, so a FRONTEND_URL with a trailing slash can't
// produce "//accept-invitation" (React Router sends that to the login page).
export function buildInvitationUrl(token) {
  const url = new URL("/accept-invitation", env.clientUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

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
  departmentId,
}) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!["SELLER", "EMPLOYEE", "MANAGER"].includes(role)) {
    const error = new Error(
      "Only SELLER, EMPLOYEE, and MANAGER accounts can be created through this endpoint."
    );
    error.statusCode = 400;
    throw error;
  }

  // Both access roles share one Employee record and must belong to a department.
  if (
    (role === "EMPLOYEE" || role === "MANAGER") &&
    (typeof departmentId !== "string" || !departmentId.trim())
  ) {
    const error = new Error(
      "Department selection is required for employees and managers."
    );
    error.statusCode = 400;
    throw error;
  }

  if (role === "SELLER" && departmentId != null) {
    const error = new Error(
      "Department assignment is not supported for seller accounts."
    );
    error.statusCode = 400;
    throw error;
  }

  const selectedDepartmentId = departmentId?.trim() || null;

  const rawToken = generateInvitationToken();
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date(
    Date.now() + INVITATION_EXPIRY_HOURS * 60 * 60 * 1000
  );

  const user = await prisma.$transaction(async (tx) => {
    // Validate the department within the transaction.
    if (selectedDepartmentId) {
      const department = await tx.department.findUnique({
        where: { id: selectedDepartmentId },
        select: {
          id: true,
          managerId: true,
        },
      });

      if (!department) {
        const error = new Error("The selected department does not exist.");
        error.statusCode = 400;
        throw error;
      }

      if (role === "MANAGER" && department.managerId) {
        const error = new Error(
          "The selected department already has a manager."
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

    if (role === "EMPLOYEE" || role === "MANAGER") {
      const employee = await tx.employee.create({
        data: {
          userId: createdUser.id,
          employeeCode: profile.employeeCode || null,
          designation: profile.designation || null,
          departmentId: selectedDepartmentId,
        },
      });

      if (role === "MANAGER") {
        const assignment = await tx.department.updateMany({
          where: { id: selectedDepartmentId, managerId: null },
          data: { managerId: employee.id },
        });

        if (assignment.count !== 1) {
          const error = new Error(
            "The selected department no longer exists or already has a manager."
          );
          error.statusCode = 409;
          throw error;
        }
      } else if (profile.sellerId) {
        await tx.sellerAssignment.create({
          data: { sellerId: profile.sellerId, employeeId: employee.id },
        });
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

// Creates the user, profile, department assignment, and invitation token
// in one Prisma transaction.