import crypto from "node:crypto";
import { prisma } from "../../../config/db.js"; // same import as onboarding.service.js
import AppError from "../../../utils/ApiError.js";
import { sendMail } from "../../../services/email.service.js";
import { readFile } from "node:fs/promises";
import { deleteFileService, readPrivateFile, uploadFileService } from "../../admin/uploads/uploads.service.js";
import { renderAgreement } from "./agreement.content.js";
import { createPdf } from "./agreement.pdf.js";
import { ORDER_DETAILS } from "./service-order.details.js";
import { summarise } from "./service-order.pricing.js";

const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
const OTP_MINUTES = 10;

const findCurrent = (db, onboardingId) =>
  db.agreement.findUnique({
    where: { activeKey: onboardingId },
    include: { order: { include: ORDER_DETAILS } },
  });

// Only send these fields to the browser (never otpHash)
const toView = (a) => ({
  id: a.id,
  status: a.status,
  content: a.content,
  contentHash: a.contentHash,
  totalAmount: a.totalAmount, // payable now, in paise
  summary: a.order ? summarise(a.order.items) : null, // null for older agreements without an order
  signatureMethod: a.signatureMethod,
  signerName: a.signerName,
  signedAt: a.signedAt,
});

const VERSION = 11;

async function getTemplate() {
  const file = new URL(
    `../../../../templates/agreement.html`,
    import.meta.url,
  );
  const body = (await readFile(file, "utf8")).replace(/\r\n/g, "\n");
  if (!/^\s*<!doctype html\b/i.test(body)) {
    throw new AppError(503, "Agreement template must be an HTML file");
  }

  const template = await prisma.agreementTemplate.upsert({
    where: { version: VERSION },
    update: {},
    create: {
      version: VERSION,
      title: "Marketplace Technical Support and Service Agreement",
      body,
      publishedAt: new Date(),
    },
  });
  if (template.body !== body) {
    throw new AppError(
      503,
      "Agreement file changed without a new version number",
    );
  }
  return template;
}

const MAX_AMOUNT = 2_147_483_647; // largest paise value the totalAmount column can hold

export async function getAgreement(onboarding) {
  const existing = await findCurrent(prisma, onboarding.id);
  if (existing && existing.status !== "PENDING") return toView(existing);

  if (onboarding.status !== "AGREEMENT_PENDING") {
    if (existing) return toView(existing);
    throw new AppError(
      409,
      "Complete business details and service selection first",
    );
  }

  const template = await getTemplate();
  if (existing?.templateId === template.id) return toView(existing);

  try {
    await prisma.$transaction(async (tx) => {
      // Locks the row so details cannot change while the text is built
      const { count } = await tx.sellerOnboarding.updateMany({
        where: { id: onboarding.id, status: "AGREEMENT_PENDING" },
        data: { lastActivityAt: new Date() },
      });
      if (count !== 1)
        throw new AppError(409, "Status changed. Refresh and try again");

      const current = await findCurrent(tx, onboarding.id);
      if (
        current &&
        (current.status === "SIGNED" || current.templateId === template.id)
      ) {
        return;
      }
      if (current) {
        await tx.agreement.update({
          where: { id: current.id },
          data: {
            status: "VOID",
            activeKey: null,
            otpHash: null,
            otpExpiresAt: null,
          },
        });
      }

      const order = await tx.serviceOrder.findFirst({
        where: { sellerProfileId: onboarding.sellerProfile.id, status: "CONFIRMED" },
        include: ORDER_DETAILS,
      });
      if (!order) throw new AppError(409, "Select your services first");
      const profile = await tx.sellerProfile.findUnique({
        where: { id: onboarding.sellerProfile.id },
      });
      if (!profile) throw new AppError(404, "Seller profile not found");

      const { content, totalAmount } = renderAgreement(template.body, profile, order);
      if (totalAmount > MAX_AMOUNT) {
        throw new AppError(409, "This order is too large to sign online. Contact your sales manager.");
      }
      await tx.agreement.create({
        data: {
          onboardingId: onboarding.id,
          templateId: template.id,
          orderId: order.id,
          activeKey: onboarding.id,
          content,
          contentHash: sha256(content),
          totalAmount,
        },
      });
    });
  } catch (err) {
    // P2002: another request created it at the same moment
    if (err.code !== "P2002") throw err;
  }
  const current = await findCurrent(prisma, onboarding.id);
  if (!current) throw new AppError(409, "Your services changed. Refresh and try again");
  return toView(current);
}

export async function sendOtp(onboarding) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (!agreement || agreement.status !== "PENDING") {
    throw new AppError(409, "There is no agreement waiting for signature");
  }

  const wait =
    (agreement.otpExpiresAt?.getTime() ?? 0) -
    Date.now() -
    (OTP_MINUTES - 1) * 60000;
  if (wait > 0)
    throw new AppError(
      429,
      "Please wait a minute before requesting another code",
    );

  const user = await prisma.user.findUnique({
    where: { id: onboarding.sellerProfile.userId },
  });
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

const CHANGED = "The agreement has changed. Reload and review it again";

// The pending agreement, only if it is the exact text the seller was looking at
async function findForSigning(onboarding, { agreementId, contentHash }) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (
    agreement?.status !== "PENDING" ||
    agreement.id !== agreementId ||
    agreement.contentHash !== contentHash
  ) {
    throw new AppError(409, CHANGED);
  }
  return agreement;
}

// Marks the agreement signed, locks the order and moves the seller on, all or nothing.
// With nothing to pay now (for example only a monthly plan), the payment step is skipped.
function completeSigning(onboarding, agreement, signature) {
  const nextStatus = agreement.totalAmount > 0 ? "PAYMENT_PENDING" : "PASSWORD_PENDING";
  return prisma.$transaction(async (tx) => {
    const moved = await tx.sellerOnboarding.updateMany({
      where: { id: onboarding.id, status: "AGREEMENT_PENDING" },
      data: { status: nextStatus, lastActivityAt: new Date() },
    });
    const signed = await tx.agreement.updateMany({
      where: { id: agreement.id, status: "PENDING" },
      data: {
        ...signature,
        status: "SIGNED",
        signedAt: new Date(),
        otpHash: null,
        otpExpiresAt: null,
      },
    });
    // From here the order can never change
    const agreed = agreement.orderId
      ? await tx.serviceOrder.updateMany({
          where: { id: agreement.orderId, status: "CONFIRMED" },
          data: { status: "AGREED" },
        })
      : { count: 1 };
    if (moved.count !== 1 || signed.count !== 1 || agreed.count !== 1) {
      throw new AppError(409, CHANGED);
    }

    // Admin and managers see the seller as contracted from this moment
    await tx.sellerProfile.update({
      where: { id: onboarding.sellerProfileId },
      data: { isContracted: true, contractedAt: new Date() },
    });
    await tx.onboardingEvent.create({
      data: {
        onboardingId: onboarding.id,
        fromStatus: "AGREEMENT_PENDING",
        toStatus: nextStatus,
      },
    });
    return { status: nextStatus };
  });
}

// Option 1: accept online with the emailed code
export async function signAgreement(onboarding, input, meta) {
  const agreement = await findForSigning(onboarding, input);

  // Counts the attempt before checking the code
  const attempt = await prisma.agreement.updateMany({
    where: {
      id: agreement.id,
      otpAttempts: { lt: 5 },
      otpExpiresAt: { gt: new Date() },
    },
    data: { otpAttempts: { increment: 1 } },
  });
  if (attempt.count !== 1 || sha256(input.otp) !== agreement.otpHash) {
    throw new AppError(400, "Invalid or expired code");
  }

  const result = await completeSigning(onboarding, agreement, {
    signatureMethod: "OTP",
    signerName: input.signerName,
    signerIp: meta.ip,
    userAgent: meta.userAgent,
  });

  // The signature already counts. If this fails, the next download creates and stores the PDF.
  try {
    await storeSignedPdf(await findCurrent(prisma, onboarding.id));
  } catch (err) {
    console.error(`Signed PDF not stored for agreement ${agreement.id}:`, err.message);
  }
  return result;
}

// Option 2: upload a scan of the printed and signed agreement
export async function uploadSignedAgreement(onboarding, input, file, meta) {
  if (!file) throw new AppError(400, "Choose the signed agreement PDF");
  if (file.buffer.subarray(0, 5).toString() !== "%PDF-") {
    throw new AppError(400, "This file is not a valid PDF");
  }
  const agreement = await findForSigning(onboarding, input);

  const { publicId, resourceType } = await uploadFileService({
    type: "signed-agreement",
    file,
    // A new name each time, so a failed attempt can never replace a signed file
    publicId: `${agreement.id}-${crypto.randomUUID()}`,
  });
  try {
    return await completeSigning(onboarding, agreement, {
      signatureMethod: "UPLOAD",
      signerName: input.signerName,
      signerIp: meta.ip,
      userAgent: meta.userAgent,
      pdfPublicId: publicId,
    });
  } catch (err) {
    await deleteFileService({ publicId, resourceType, isPrivate: true }).catch(() => {});
    throw err;
  }
}

// Creates the PDF of an agreement signed online and keeps it in private storage
async function storeSignedPdf(agreement) {
  const buffer = await createPdf(agreement);
  const { publicId } = await uploadFileService({
    type: "signed-agreement",
    file: { buffer },
    publicId: `${agreement.id}-signed`,
  });
  await prisma.agreement.update({ where: { id: agreement.id }, data: { pdfPublicId: publicId } });
  return buffer;
}

export async function getAgreementPdf(onboarding) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (!agreement) throw new AppError(404, "Agreement not found");

  if (agreement.status !== "SIGNED") return createPdf(agreement);
  if (agreement.pdfPublicId) {
    return readPrivateFile({ publicId: agreement.pdfPublicId, format: "pdf" });
  }
  return storeSignedPdf(agreement);
}
