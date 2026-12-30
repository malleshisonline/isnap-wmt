import crypto from "node:crypto";
import { prisma } from "../config/db.js"
import sendInvitationEmail from "../services/email.service.js";
import { sendAdminOverdueEmail, sendBillReminder } from "../modules/seller/bills/bill.emails.js";

export async function createInviteLink(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await prisma.$transaction([
    prisma.emailVerificationToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000) },
    }),
  ]);
  return `${process.env.FRONTEND_URL}/onboarding/start#token=${token}`;
}

const SENDERS = {
  SELLER_INVITE: async (job) => {
    const link = await createInviteLink(job.data.userId);
    console.log("link",link)
    await sendInvitationEmail({ email: job.to, name: "Seller", invitationUrl: link });
  },
  BILL_REMINDER: sendBillReminder,
  BILL_OVERDUE_ADMIN: sendAdminOverdueEmail,
};

export async function sendPending() {
  const jobs = await prisma.emailOutbox.findMany({
    where: { sentAt: null, attempts: { lt: 5 }, template: { in: Object.keys(SENDERS) } },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  for (const job of jobs) {
    try {
      await SENDERS[job.template](job);
      await prisma.emailOutbox.update({ where: { id: job.id }, data: { sentAt: new Date(), lastError: null } });
    } catch (err) {
      await prisma.emailOutbox.update({
        where: { id: job.id },
        data: { attempts: { increment: 1 }, lastError: String(err.message) },
      });
    }
  }
}

// This lock is process-local; run only one worker process for this outbox.
let busy = false;
let workerInterval;

export async function processEmailOutbox() {
  if (busy) return;
  busy = true;
  try {
    await sendPending();
  } catch (err) {
    console.error("Email worker:", err.message);
  } finally {
    busy = false;
  }
}

export function startEmailWorker() {
  if (workerInterval) return;
  void processEmailOutbox();
  workerInterval = setInterval(() => {
    void processEmailOutbox();
  }, 15000);
}