import crypto from "node:crypto";
import Handlebars from "handlebars";
import puppeteer from "puppeteer";
import { prisma } from "../../../config/db.js"; // same import as onboarding.service.js
import AppError from "../../../utils/ApiError.js";
import { sendMail } from "../../../services/email.service.js";
import { readFile } from "node:fs/promises";

const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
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

const formatAmount = (paise) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);

export function buildAgreementData(profile, effectiveDate = new Date()) {
  let subtotal = 0;
  let taxAmount = 0;

  const sellerServices = profile.services ?? [];
  for (const sellerService of sellerServices) {
    if (sellerService.cost == null || sellerService.quotePending) {
      throw new AppError(
        409,
        "An admin must set the final price for every requested quote before the agreement can be created",
      );
    }
  }

  const kamServices = sellerServices.filter(
    (row) => row.service?.pricingModel === "SALES_BAND",
  );
  const services = sellerServices
    .filter((row) => row.service?.pricingModel !== "SALES_BAND")
    .map((row) => {
      const charge = row.cost;
      const tax = Math.round((charge * Number(row.taxRate ?? 0)) / 100);
      subtotal += charge;
      taxAmount += tax;
      const storedNames =
        row.selection?.marketplaceNames?.filter(Boolean) ?? [];
      const marketplaceNames = storedNames.length
        ? storedNames
        : (row.selection?.marketplaceIds ?? [])
            .map(
              (id) =>
                row.service?.marketplaces?.find(
                  (link) => link.marketplaceId === id,
                )?.marketplace?.name,
            )
            .filter(Boolean);

      return {
        name: row.serviceName ?? row.service?.name ?? "",
        marketplaces: marketplaceNames.join(", ") || null,
        quantity: row.selection?.productCount ?? null,
        charge: formatAmount(charge),
      };
    });

  const kamRanges = kamServices.flatMap((row) => {
    const bands = row.service?.salesBands ?? [];
    if (bands.length === 0) {
      throw new AppError(
        409,
        `KAM pricing bands are not configured for '${row.serviceName ?? row.service?.name ?? "the selected service"}'`,
      );
    }
    return bands.map((band) => ({
      label:
        kamServices.length > 1
          ? `${row.serviceName}: ${band.label}`
          : band.label,
      percent: band.commissionBps / 100,
    }));
  });

  return {
    data: {
      effectiveDate: new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }).format(effectiveDate),
      businessName: profile.businessName,
      gstNumber: profile.gstNumber,
      address: profile.address,
      city: profile.city,
      state: profile.state,
      pincode: profile.pincode,
      spocName: profile.spocName,
      services,
      kamRanges: kamServices.length ? kamRanges : null,
      subtotal: formatAmount(subtotal),
      taxAmount: formatAmount(taxAmount),
      totalAmount: formatAmount(subtotal + taxAmount),
    },
    totalAmount: subtotal + taxAmount,
  };
}

export function renderAgreement(body, profile, effectiveDate = new Date()) {
  const { data, totalAmount } = buildAgreementData(profile, effectiveDate);
  const content = Handlebars.compile(body, { strict: true })(data);
  return { content, totalAmount };
}

const VERSION = 10;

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
    const created = await prisma.$transaction(async (tx) => {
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
        return current;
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

      const profile = await tx.sellerProfile.findUnique({
        where: { id: onboarding.sellerProfile.id },
        include: {
          services: {
            include: {
              service: {
                include: {
                  salesBands: { orderBy: { sortOrder: "asc" } },
                  marketplaces: {
                    include: {
                      marketplace: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });
      if (!profile) throw new AppError(404, "Seller profile not found");

      const { content, totalAmount } = renderAgreement(template.body, profile);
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
    if (err.code === "P2002")
      return toView(await findCurrent(prisma, onboarding.id));
    throw err;
  }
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

export async function signAgreement(onboarding, input, meta) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (
    !agreement ||
    agreement.status !== "PENDING" ||
    agreement.id !== input.agreementId ||
    agreement.contentHash !== input.contentHash
  ) {
    throw new AppError(
      409,
      "The agreement has changed. Reload and review it again",
    );
  }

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
      throw new AppError(
        409,
        "The agreement has changed. Reload and review it again",
      );
    }

    await tx.onboardingEvent.create({
      data: {
        onboardingId: onboarding.id,
        fromStatus: "AGREEMENT_PENDING",
        toStatus: "PAYMENT_PENDING",
      },
    });
    return { status: "PAYMENT_PENDING" };
  });
}

export async function getAgreementPdf(onboarding) {
  const agreement = await findCurrent(prisma, onboarding.id);
  if (!agreement) throw new AppError(404, "Agreement not found");

  const html = /^\s*<!doctype html\b/i.test(agreement.content)
    ? agreement.content
    : `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm}body{font:11pt Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>${Handlebars.escapeExpression(agreement.content)}</body></html>`;
  const record =
    agreement.status === "SIGNED"
      ? `<section style="margin-top:28px;padding-top:14px;border-top:1px solid #cbd5cc;font:11pt Arial,sans-serif"><h2>Electronic acceptance record</h2><p>Accepted electronically by: ${Handlebars.escapeExpression(agreement.signerName ?? "")}</p><p>Date (UTC): ${agreement.signedAt.toISOString()}</p><p>Verified by email OTP. Agreement ID: ${Handlebars.escapeExpression(agreement.id)}</p><p>Content SHA-256: ${agreement.contentHash}</p></section>`
      : `<p style="margin-top:28px;font:11pt Arial,sans-serif">DRAFT - NOT SIGNED</p>`;
  const pdfHtml = html.includes("</main>")
    ? html.replace("</main>", `${record}</main>`)
    : html.replace("</body>", `${record}</body>`);

  const browser = await puppeteer.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(pdfHtml, { waitUntil: "load" });
    return Buffer.from(
      await page.pdf({
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
      }),
    );
  } finally {
    await browser.close();
  }
}
