
import crypto from "crypto"
import {prisma} from '../config/db.js'

export const INVITATION_EXPIRY_HOURS = 24;

function generateInvitationToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createInvitedUser({ name, email, role, profile }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!["SELLER", "EMPLOYEE", "MANAGER"].includes(role)) {
    const error = new Error(
      "Only SELLER, EMPLOYEE, and MANAGER accounts can be created through this endpoint."
    );
    error.statusCode = 400;
    throw error;
  }

  const rawToken = generateInvitationToken();
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date(
    Date.now() + INVITATION_EXPIRY_HOURS * 60 * 60 * 1000
  );

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: null,
        role,
        accountStatus: "INVITED",
      },
    });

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
      await tx.employeeProfile.create({
        data: {
          userId: createdUser.id,
          employeeCode: profile.employeeCode || null,
          department: profile.department || null,
          designation: profile.designation || null,
          sellerId: profile.sellerId || null,
        },
      });
    }

    if (role === "MANAGER") {
      await tx.managerProfile.create({
        data: {
          userId: createdUser.id,
          managerCode: profile.managerCode || null,
          department: profile.department || null,
        },
      });
    }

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


//This service creates the account, the role-specific profile, and the hashed invitation token in one Prisma transaction