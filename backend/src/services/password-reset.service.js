import crypto from "crypto"
import bcrypt from "bcryptjs"
import { prisma } from "../config/db.js";
import { sendPasswordResetEmail } from "./email.service.js";
import { env } from "../config/env.js";


const RESET_TOKEN_EXPIRY_MS = 15 * 60 * 1000;

export async function requestPasswordReset(email) {
    const normaliZedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
        where: { email: normaliZedEmail },
        select: {
            id: true,
            name: true,
            email: true,
            accountStatus: true,
            passwordHash: true,
            emailVerifiedAt: true,

        }
    })

    //do not reveal whether an account exists or is elgible for reset

    if (
        !user ||
        !user.passwordHash ||
        user.accountStatus !== 'ACTIVE' ||
        !user.emailVerifiedAt
    ) {
        return;
    }

    const rawToken = crypto.randomBytes(32).toString("hex")

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex")

    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

    //Invalidate older outstanding reset email for this user

    await prisma.passwordResetToken.updateMany({
        where: {
            userId: user.id,
            usedAt: null
        },
        data: {
            usedAt: new Date(),
        }
    })
    await prisma.passwordResetToken.create({
        data: {
            userId: user.id,
            tokenHash,
            expiresAt,
        }
    })

    const frontendUrl = env.clientUrl;

    if (!frontendUrl) {
        await prisma.passwordResetToken.updateMany({
            where: { tokenHash },
            data: { usedAt: new Date() },
        });

        throw new Error("FRONTEND_URL is not configured.");
    }

    const resetUrl = new URL("/reset-password", frontendUrl);
    resetUrl.searchParams.set("token", rawToken);

    try {
        await sendPasswordResetEmail({
            email: user.email,
            name: user.name,
            resetUrl: resetUrl.toString(),
        });
    } catch (error) {
        //do not leave an active token when its email was not delivered
        await prisma.passwordResetToken.updateMany({
            where: {
                tokenHash, usedAt: null
            },
            data: { usedAt: new Date() },
        })
    }


}

export async function resetPassword({ token, newPassword }) {
    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
        const resetToken = await tx.passwordResetToken.findFirst({
            where: {
                tokenHash,
                usedAt: null,
                expiresAt: { gt: now },
            },
            select: {
                id: true,
                userId: true,
            },
        });

        if (!resetToken) {
            const error = new Error("Invalid or expired password reset link.");
            error.status = 400;
            throw error;
        }

        // Conditionally claim the token so concurrent requests cannot reuse it.
        const claimed = await tx.passwordResetToken.updateMany({
            where: {
                id: resetToken.id,
                usedAt: null,
                expiresAt: { gt: now },
            },
            data: { usedAt: now },
        });

        if (claimed.count !== 1) {
            const error = new Error("Invalid or expired password reset link.");
            error.status = 400;
            throw error;
        }

        await tx.user.update({
            where: { id: resetToken.userId },
            data: { passwordHash },
        });

        // Invalidate every other outstanding reset link for this user.
        await tx.passwordResetToken.updateMany({
            where: {
                userId: resetToken.userId,
                usedAt: null,
            },
            data: { usedAt: now },
        });

        // Remove this user's existing sessions from connect-pg-simple.
        // The session configuration uses the "user_sessions" table.
        await tx.$executeRaw`
      DELETE FROM "user_sessions"
      WHERE sess->>'userId' = ${resetToken.userId}
    `;
    });
}