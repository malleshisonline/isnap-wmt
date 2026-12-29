import { describe, expect, it } from "vitest";
import { previewSelection } from "./services.pricing.js";
import { checkPlan, missingForSale } from "./services.rules.js";

const segment = (id, status = "ACTIVE") => ({ id, name: id, status });
const link = (id, segmentId, status = "ACTIVE", segmentStatus = "ACTIVE") => ({
  marketplace: { id, name: id, status, segment: segment(segmentId, segmentStatus) },
});
const plan = (data = {}) => ({
  id: "p1", name: "Standard", status: "ACTIVE", basis: "PER_MARKETPLACE", billingCycle: "ONE_TIME",
  termMonths: null, depositAmount: null, rates: [{ segmentId: null, unitAmount: 500000 }], commissionSlabs: [], ...data,
});
const service = (data = {}) => ({
  name: "Launch", gstRateBps: 1800, needsMarketplaces: true,
  marketplaces: [link("amazon", "national"), link("blinkit", "quick")], pricingPlans: [plan()], ...data,
});

describe("missingForSale", () => {
  it("is empty when GST, a plan and every segment's price are set", () => {
    expect(missingForSale(service())).toEqual([]);
    expect(missingForSale(service({ gstRateBps: 0 }))).toEqual([]);
  });

  it("lists everything missing from a new service", () => {
    expect(missingForSale(service({ gstRateBps: null, marketplaces: [], pricingPlans: [] }))).toHaveLength(3);
  });

  it("names the segments without a price, ignoring inactive ones", () => {
    const pricingPlans = [plan({ rates: [{ segmentId: "national", unitAmount: 1 }] })];
    expect(missingForSale(service({ pricingPlans }))).toEqual(["Standard: enter a price for quick."]);
    const marketplaces = [link("amazon", "national"), link("blinkit", "quick", "INACTIVE"), link("ebay", "world", "ACTIVE", "INACTIVE")];
    expect(missingForSale(service({ pricingPlans, marketplaces }))).toEqual([]);
  });

  it("does not count an inactive plan", () => {
    expect(missingForSale(service({ pricingPlans: [plan({ status: "INACTIVE" })] }))).toEqual(["Add an active pricing plan."]);
  });

  it("rejects per-marketplace prices when the service has no marketplaces", () => {
    expect(missingForSale(service({ needsMarketplaces: false, marketplaces: [] }))).toHaveLength(1);
  });
});

describe("checkPlan", () => {
  const commission = (commissionSlabs, data = {}) =>
    ({ basis: "GMV_COMMISSION", billingCycle: "MONTHLY", termMonths: 36, commissionSlabs, ...data });
  const slab = (minMonthlyGmv, commissionBps = 100) => ({ minMonthlyGmv, commissionBps });

  it("sorts slabs and keeps the extra paisa of an 'above' slab", () => {
    expect(checkPlan(commission([slab(30_000_000_01), slab(0)])).commissionSlabs.map((s) => s.minMonthlyGmv))
      .toEqual([0, 30_000_000_01]);
  });

  it.each([
    ["no slabs", commission([])],
    ["a first slab above ₹0", commission([slab(100)])],
    ["duplicate starts", commission([slab(0), slab(1000), slab(1000)])],
    ["'from' and 'above' the same amount", commission([slab(0), slab(1000), slab(1001)])],
    ["a slab starting part-way through a rupee", commission([slab(0), slab(1050)])],
    ["one-time commission", commission([slab(0)], { billingCycle: "ONE_TIME" })],
    ["a monthly plan without a term", { basis: "FLAT", billingCycle: "MONTHLY", rates: [{ segmentId: null, unitAmount: 1 }] }],
    ["no price", { basis: "PER_SKU", billingCycle: "ONE_TIME", rates: [] }],
    ["a flat fee per segment", { basis: "FLAT", billingCycle: "ONE_TIME", rates: [{ segmentId: "a", unitAmount: 1 }] }],
    ["two prices for a segment", { basis: "PER_SKU", billingCycle: "ONE_TIME", rates: [{ segmentId: "a", unitAmount: 1 }, { segmentId: "a", unitAmount: 2 }] }],
  ])("rejects %s", (_, input) => {
    expect(() => checkPlan(input)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe("previewSelection", () => {
  it("uses the segment price, then the default, and adds GST", () => {
    const priced = service({ pricingPlans: [plan({ rates: [
      { segmentId: null, unitAmount: 500000 }, { segmentId: "quick", unitAmount: 1100000 },
    ] })] });
    const { summary } = previewSelection(priced, {
      pricingPlanId: "p1", marketplaces: [{ marketplaceId: "amazon" }, { marketplaceId: "blinkit" }],
    });
    expect(summary.oneTime).toEqual({ amount: 1600000, gst: 288000, total: 1888000 });
  });

  it("rejects a marketplace the service does not offer", () => {
    expect(() => previewSelection(service(), { pricingPlanId: "p1", marketplaces: [{ marketplaceId: "etsy" }] }))
      .toThrow("not offered");
  });
});
