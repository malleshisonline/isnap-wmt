import crypto from "node:crypto";
import PDFDocument from "pdfkit";
import { prisma } from "../../../config/db.js"; // same import as onboarding.service.js
import AppError from "../../../utils/ApiError.js";
import { sendMail } from "../../../services/email.service.js";

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const OTP_MINUTES = 10;

const findCurrent = (db, onboardingId) =>
  db.agreement.findUnique({ where: { activeKey: onboardingId } });

// Only send these fields to the browser (never otpHash)
const toView = (a) => ({
  id: a.id,
  status: a.status,
  content: a.content,
  contentHash: a.contentHash,
  totalAmount: a.totalAmount,
  signerName: a.signerName,
  signedAt: a.signedAt,
});

function render(body, profile) {
  let total = 0;
  const lines = profile.services.map((s, i) => {
    const paise = Math.round(Number(s.cost) * 100);
    const tax = Math.round((paise * Number(s.taxRate ?? 0)) / 100);
    total += paise + tax;
    return `${i + 1}. ${s.serviceName}: INR ${(paise / 100).toFixed(2)} + tax INR ${(tax / 100).toFixed(2)}; ${s.duration}, ${s.noOfDays} days`;
  });

  const values = {
    ...profile,
    services: lines.join("\n"),
    totalAmount: `INR ${(total / 100).toFixed(2)}`,
  };
  const content = body.replace(/{{(\w+)}}/g, (_, key) => String(values[key] ?? "-"));
  return { content, totalAmount: (total / 100).toFixed(2) };
}

export async function getAgreement(onboarding) {
  const existing = await findCurrent(prisma, onboarding.id);
  if (existing) return toView(existing);

  if (onboarding.status !== "AGREEMENT_PENDING") {
    throw new AppError(409, "Complete business details and service selection first");
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Locks the row so details cannot change while the text is built
      const { count } = await tx.sellerOnboarding.updateMany({
        where: { id: onboarding.id, status: "AGREEMENT_PENDING" },
        data: { lastActivityAt: new Date() },
      });
      if (count !== 1) throw new AppError(409, "Status changed. Refresh and try again");

      const template = await tx.agreementTemplate.findFirst({
        where: { publishedAt: { not: null } },
        orderBy: { version: "desc" },
      });
      if (!template) throw new AppError(503, "Agreement template is not available");

      const profile = await tx.sellerProfile.findUnique({
        where: { id: onboarding.sellerProfile.id },
        include: { services: true },
      });

      const { content, totalAmount } = render(template.body, profile);

      return tx.agreement.create({
        data: {
          onboardingId: onboarding.id,
          templateId: template.id,
          activeKey: onboarding.id,
          content,
          contentHash: sha256(content),
          totalAmount,
        },
      });
    });
    return toView(created);
  } catch (err) {
    // Another request created it at the same moment
    if (err.code === "P2002") return toView(await findCurrent(prisma, onboarding.id));
    throw err;
  }
}

export async function sendOtp(onboarding) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (!agreement || agreement.status !== "PENDING") {
    throw new AppError(409, "There is no agreement waiting for signature");
  }

  const wait = (agreement.otpExpiresAt?.getTime() ?? 0) - Date.now() - (OTP_MINUTES - 1) * 60000;
  if (wait > 0) throw new AppError(429, "Please wait a minute before requesting another code");

  const user = await prisma.user.findUnique({ where: { id: onboarding.sellerProfile.userId } });
  const otp = String(crypto.randomInt(100000, 1000000));

  await prisma.agreement.update({
    where: { id: agreement.id },
    data: {
      otpHash: sha256(otp),
      otpExpiresAt: new Date(Date.now() + OTP_MINUTES * 60000),
      otpAttempts: 0,
    },
  });

  await sendMail({
    to: user.email,
    subject: "Your iSNAP agreement signing code",
    text: `Your signing code is ${otp}. It expires in ${OTP_MINUTES} minutes.`,
  });
}

export async function signAgreement(onboarding, input, meta) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (
    !agreement ||
    agreement.status !== "PENDING" ||
    agreement.id !== input.agreementId ||
    agreement.contentHash !== input.contentHash
  ) {
    throw new AppError(409, "The agreement has changed. Reload and review it again");
  }

  // Counts the attempt before checking the code
  const attempt = await prisma.agreement.updateMany({
    where: { id: agreement.id, otpAttempts: { lt: 5 }, otpExpiresAt: { gt: new Date() } },
    data: { otpAttempts: { increment: 1 } },
  });
  if (attempt.count !== 1 || sha256(input.otp) !== agreement.otpHash) {
    throw new AppError(400, "Invalid or expired code");
  }

  return prisma.$transaction(async (tx) => {
    const moved = await tx.sellerOnboarding.updateMany({
      where: { id: onboarding.id, status: "AGREEMENT_PENDING" },
      data: { status: "PAYMENT_PENDING", lastActivityAt: new Date() },
    });
    const signed = await tx.agreement.updateMany({
      where: { id: agreement.id, status: "PENDING" },
      data: {
        status: "SIGNED",
        signerName: input.signerName,
        signedAt: new Date(),
        signerIp: meta.ip,
        userAgent: meta.userAgent,
        otpHash: null,
        otpExpiresAt: null,
      },
    });
    if (moved.count !== 1 || signed.count !== 1) {
      throw new AppError(409, "The agreement has changed. Reload and review it again");
    }

    await tx.onboardingEvent.create({
      data: { onboardingId: onboarding.id, fromStatus: "AGREEMENT_PENDING", toStatus: "PAYMENT_PENDING" },
    });
    return { status: "PAYMENT_PENDING" };
  });
}

export async function getAgreementPdf(onboarding) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (!agreement) throw new AppError(404, "Agreement not found");

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  doc.fontSize(11).text(agreement.content);
  doc.moveDown(2);

  if (agreement.status === "SIGNED") {
    doc.text(`Accepted electronically by: ${agreement.signerName}`);
    doc.text(`Date (UTC): ${agreement.signedAt.toISOString()}`);
    doc.text(`Verified by email OTP. Agreement ID: ${agreement.id}`);
    doc.fontSize(8).text(`Content SHA-256: ${agreement.contentHash}`);
  } else {
    doc.text("DRAFT - NOT SIGNED");
  }

  doc.end();
  return doc;
}