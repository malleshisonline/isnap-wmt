import { describe, expect, it } from "vitest";
import { priceSelection, summarise } from "./service-order.pricing.js";

const service = (name, extra) => ({ name, gstRateBps: 1800, needsMarketplaces: true, ...extra });
const plan = (basis, extra) => ({
  basis, billingCycle: "ONE_TIME", depositAmount: null, rates: [], commissionSlabs: [], ...extra,
});
const amazon = { id: "amz", name: "Amazon", segmentId: "national" };
const blinkit = { id: "blk", name: "Blinkit", segmentId: "quick" };

const launchPlan = plan("PER_MARKETPLACE", {
  rates: [{ segmentId: "national", unitAmount: 500000 }, { segmentId: "quick", unitAmount: 1100000 }],
});
const cataloguePlan = plan("PER_SKU", { rates: [{ segmentId: null, unitAmount: 15000 }] });
const subscriptionPlan = plan("PER_MARKETPLACE", {
  billingCycle: "MONTHLY", rates: [{ segmentId: null, unitAmount: 1600000 }],
});
const commissionPlan = plan("GMV_COMMISSION", {
  billingCycle: "MONTHLY", depositAmount: 2900000, commissionSlabs: [{ id: "x", minMonthlyGmv: 0n, commissionBps: 1000 }],
});

describe("priceSelection", () => {
  it("charges launch by segment, with 18% GST on top", () => {
    const { charges } = priceSelection(service("Launch"), launchPlan, [amazon, blinkit]);
    expect(charges.map((c) => [c.marketplaceId, c.amount, c.gstAmount])).toEqual([
      ["amz", 500000n, 90000n],
      ["blk", 1100000n, 198000n],
    ]);
  });

  it("charges the catalogue by each marketplace's own SKU count", () => {
    const { charges } = priceSelection(service("Catalogue"), cataloguePlan, [
      { ...amazon, skuCount: 100 }, { ...blinkit, skuCount: 200 },
    ]);
    expect(charges.map((c) => [c.quantity, c.amount])).toEqual([[100, 1500000n], [200, 3000000n]]);
  });

  it("keeps commission as slabs plus one deposit without GST", () => {
    const result = priceSelection(service("KAM"), commissionPlan, [amazon, blinkit]);
    expect(result.charges).toHaveLength(1);
    expect(result.charges[0]).toMatchObject({ type: "REFUNDABLE_DEPOSIT", amount: 2900000n, gstAmount: 0n });
    expect(result.commissionSlabs).toEqual([{ minMonthlyGmv: 0n, commissionBps: 1000 }]);
  });

  it("charges a flat service once and rounds GST to the nearest paisa", () => {
    const flat = plan("FLAT", { rates: [{ segmentId: null, unitAmount: 103 }] });
    const { charges } = priceSelection(service("Flat", { needsMarketplaces: false }), flat, []);
    expect(charges[0]).toMatchObject({ amount: 103n, gstAmount: 19n, marketplaceId: null });
  });

  it("rejects incomplete, irrelevant or unpriced input", () => {
    const run = (p, m, s = service("X")) => () => priceSelection(s, p, m);
    expect(run(launchPlan, [])).toThrow(/at least one marketplace/);
    expect(run(cataloguePlan, [amazon])).toThrow(/number of SKUs for Amazon/);
    expect(run(launchPlan, [{ ...amazon, skuCount: 5 }])).toThrow(/does not apply/);
    expect(run(launchPlan, [{ id: "e", name: "Etsy", segmentId: "intl" }])).toThrow(/Etsy is not configured/);
    expect(run(launchPlan, [amazon], service("X", { needsMarketplaces: false }))).toThrow(/do not apply/);
  });
});

describe("summarise", () => {
  it("separates what is payable now from monthly fees", () => {
    const price = (p, m, termMonths = null) => ({ termMonths, ...priceSelection(service("S"), p, m) });
    expect(summarise([
      price(launchPlan, [amazon]),
      price(subscriptionPlan, [amazon, blinkit], 12),
    ])).toEqual({
      oneTime: { amount: 500000, gst: 90000, total: 590000 },
      monthly: { amount: 3200000, gst: 576000, total: 3776000 },
      refundableDeposit: 0,
      payableNow: 590000,
      fixedContractValue: 590000 + 3776000 * 12,
      hasCommission: false,
    });
    expect(summarise([price(commissionPlan, [amazon], 36)])).toMatchObject({
      payableNow: 2900000, fixedContractValue: 0, hasCommission: true,
    });
  });
});
