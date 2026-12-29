// Last onboarding step: the seller chooses a password and the account becomes active.
import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db.js";
import AppError from "../../../utils/ApiError.js";

export async function setPassword(onboarding, password) {
  if (onboarding.status !== "PASSWORD_PENDING") {
    throw new AppError(409, "You can set a password after the earlier steps are complete");
  }
  const { userId } = onboarding.sellerProfile;
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    // Only one request can finish the onboarding
    const finished = await tx.sellerOnboarding.updateMany({
      where: { id: onboarding.id, status: "PASSWORD_PENDING" },
      data: { status: "COMPLETED", completedAt: now, lastActivityAt: now },
    });
    // Only an invited account, so this can never re-activate a suspended one
    const activated = await tx.user.updateMany({
      where: { id: userId, role: "SELLER", accountStatus: "INVITED", emailVerifiedAt: { not: null } },
      data: { passwordHash, accountStatus: "ACTIVE" },
    });
    if (finished.count !== 1 || activated.count !== 1) {
      throw new AppError(409, "This account cannot be activated. Contact support");
    }

    await tx.emailVerificationToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: now },
    });
    await tx.onboardingEvent.create({
      data: { onboardingId: onboarding.id, fromStatus: "PASSWORD_PENDING", toStatus: "COMPLETED" },
    });
  });
}
