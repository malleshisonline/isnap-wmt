// Set AGREEMENT_TEMPLATE_VERSION to an unused version in .env, then run:
// node --env-file=.env scripts/seed-agreement-template.js
// New templates remain unpublished until approved.
import { readFile } from "node:fs/promises";
import { prisma } from "../src/config/db.js";

const version = Number(process.env.AGREEMENT_TEMPLATE_VERSION ?? 3);
const body = await readFile(new URL("../templates/agreement.html", import.meta.url), "utf8");

try {
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new Error("AGREEMENT_TEMPLATE_VERSION must be a positive integer.");
  }

  const existing = await prisma.agreementTemplate.findUnique({ where: { version } });
  if (existing) {
    throw new Error(
      `Agreement template version ${version} already exists. Choose an unused version; existing templates are never overwritten.`,
    );
  }

  await prisma.agreementTemplate.create({
    data: {
      version,
      title: "Marketplace Technical Support and Service Agreement",
      body,
      publishedAt: null,
    },
  });
  console.log(`Created unpublished agreement template version ${version}.`);
} finally {
  await prisma.$disconnect();
}
