// Run once: node --env-file=.env scripts/seed-agreement-template.js
// SAMPLE TEXT ONLY. Replace with the MOU approved by your manager or lawyer.
import { prisma } from "../src/config/db.js";

const body = `MEMORANDUM OF UNDERSTANDING (SAMPLE)

Between iSNAP and {{businessName}} ({{businessType}}).

Address: {{address}}, {{city}}, {{state}} - {{pincode}}
GSTIN: {{gstNumber}}
Contact person: {{spocName}}, {{spocMobileNumber}}

SELECTED SERVICES
{{services}}

Total payable: {{totalAmount}}

TERMS AND CONDITIONS
1. Sample term: replace with the approved terms.
2. Sample term: replace with the approved refund and cancellation policy.`;

await prisma.agreementTemplate.upsert({
  where: { version: 1 },
  update: {},
  create: { version: 1, title: "Seller MOU", body, publishedAt: new Date() },
});
console.log("Agreement template ready");
await prisma.$disconnect();