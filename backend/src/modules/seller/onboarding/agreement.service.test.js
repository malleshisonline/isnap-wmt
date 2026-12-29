import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderAgreement, slabLabel } from "./agreement.content.js";
import { agreementHtml } from "./agreement.pdf.js";

const template = readFileSync(new URL("../../../../templates/agreement.html", import.meta.url), "utf8");

const business = {
  businessName: "Example Business", gstNumber: null, address: "1 Test Road", city: "Hyderabad",
  state: "Telangana", pincode: "500001", spocName: "Example Contact",
};
const on = (name) => ({ marketplace: { name } });
const line = (type, unitAmount, quantity, marketplace) => {
  const amount = BigInt(unitAmount * quantity);
  const gstRateBps = type === "REFUNDABLE_DEPOSIT" ? 0 : 1800;
  return {
    type, unitAmount, quantity, amount, gstRateBps, gstAmount: (amount * BigInt(gstRateBps)) / 10000n,
    orderItemMarketplace: marketplace ? on(marketplace) : null,
  };
};
const item = (data) => ({ planName: "Standard", termMonths: null, commissionSlabs: [], marketplaces: [], ...data });
const slabs = [
  { minMonthlyGmv: 0n, commissionBps: 1000 },
  { minMonthlyGmv: 100000000n, commissionBps: 800 },
  { minMonthlyGmv: 500000000n, commissionBps: 400 },
  { minMonthlyGmv: 3000000001n, commissionBps: 200 },
];

describe("renderAgreement from a service order", () => {
  const catalogue = item({ serviceName: "Catalogue Live", charges: [line("ONE_TIME", 15000, 100, "Amazon.in")] });

  it("lists one-time charges, GST, the deposit and the commission slabs", () => {
    const { content, totalAmount } = renderAgreement(template, business, { items: [
      catalogue,
      item({
        serviceName: "KAM", planName: "Commission Model", termMonths: 36, commissionSlabs: slabs,
        marketplaces: [on("Amazon.in"), on("Flipkart")], charges: [line("REFUNDABLE_DEPOSIT", 2900000, 1)],
      }),
    ] });

    for (const text of [
      "<td>Catalogue Live</td>", "<td>100</td>", "<td>₹150.00</td>", "<td>₹15,000.00</td>", "<td>₹2,700.00</td>",
      "<td>₹29,000.00</td>", "<td>₹46,700.00</td>", "KAM - Commission Model", "Marketplaces: Amazon.in, Flipkart",
      "Term: 36 months", "<td>Below ₹10 lakh</td>", "<td>10%</td>",
    ]) expect(content).toContain(text);
    expect(content).not.toContain("Monthly fee (INR)");
    expect(totalAmount).toBe(4670000);
  });

  it("keeps monthly fees out of the amount payable now", () => {
    const { content, totalAmount } = renderAgreement(template, business, { items: [
      item({ serviceName: "KAM", planName: "Subscription Model", termMonths: 12, charges: [line("MONTHLY", 1600000, 1, "Amazon.in")] }),
    ] });

    for (const text of ["KAM - Subscription Model", "<td>12 months</td>", "<td>₹16,000.00</td>", "<td>₹18,880.00</td>"]) {
      expect(content).toContain(text);
    }
    expect(content).not.toContain("Refundable deposit");
    expect(totalAmount).toBe(0);
  });

  it("escapes seller details", () => {
    const { content } = renderAgreement(template, { ...business, businessName: "<script>x</script>" }, { items: [catalogue] });
    expect(content).not.toContain("<script>");
  });

  it("words the slab boundaries exactly", () => {
    expect(slabs.map((_, index) => slabLabel(slabs, index))).toEqual([
      "Below ₹10 lakh", "₹10 lakh to below ₹50 lakh", "₹50 lakh to ₹3 crore", "Above ₹3 crore",
    ]);
  });
});

describe("agreementHtml", () => {
  const agreement = { id: "agr1", contentHash: "abc", content: "<!doctype html><html><body><main>Terms</main></body></html>" };

  it("adds a signature block to the unsigned copy, without calling it a draft", () => {
    const html = agreementHtml({ ...agreement, status: "PENDING" });
    expect(html).toContain("Seller signature and stamp");
    expect(html).toContain("Agreement ID: agr1");
    expect(html).not.toContain("DRAFT");
  });

  it("adds the acceptance record to a copy signed online", () => {
    const html = agreementHtml({ ...agreement, status: "SIGNED", signerName: "A $& <b>", signedAt: new Date(0) });
    expect(html).toContain("Accepted electronically by: A $&amp; &lt;b&gt;");
    expect(html).not.toContain("Seller signature and stamp");
  });
});
