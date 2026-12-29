// Form rules for the service screens. Forms hold rupees and percentages as text;
// the API uses whole paise and basis points (1800 = 18%).
import { z } from "zod";

const MAX_RUPEES = 21_474_836; // the API's limit for one price
const DECIMAL = /^\d+(\.\d{1,2})?$/;

const code = z.string().trim().regex(/^[a-zA-Z0-9_-]{2,20}$/, "Use 2-20 letters, numbers, - or _.");
const whole = z.string().trim().regex(/^\d*$/, "Enter a whole number.");
const percent = z.string().trim().refine(
  (v) => v === "" || (DECIMAL.test(v) && Number(v) <= 100),
  "Enter 0 to 100, with up to 2 decimals.",
);
const price = z.string().trim().refine(
  (v) => v === "" || (DECIMAL.test(v) && Number(v) > 0 && Number(v) <= MAX_RUPEES),
  "Enter an amount above 0, with up to 2 decimals.",
);

const toHundredths = (v) => (v === "" ? null : Math.round(Number(v) * 100));
const fromHundredths = (v) => (v == null ? "" : String(v / 100));
const orNull = (v) => v.trim() || null;

// ---- Details tab ----

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Enter the service name."),
  serviceCode: code,
  groupId: z.string().min(1, "Select a group."),
  departmentId: z.string().min(1, "Select a department."),
  gst: percent,
  sortOrder: whole,
  turnaround: z.string().max(200, "Keep this under 200 characters."),
  description: z.string(),
  inclusions: z.string(),
});

export const emptyService = {
  name: "", serviceCode: "", groupId: "", departmentId: "", gst: "18", sortOrder: "0",
  turnaround: "", description: "", inclusions: "",
};

export const serviceToFormValues = (s) => ({
  name: s.name,
  serviceCode: s.serviceCode,
  groupId: s.group.id,
  departmentId: s.department.id,
  gst: fromHundredths(s.gstRateBps),
  sortOrder: String(s.sortOrder),
  turnaround: s.turnaround ?? "",
  description: s.description ?? "",
  inclusions: s.inclusions.join("\n"),
});

export const serviceToPayload = (v) => ({
  name: v.name.trim(),
  serviceCode: v.serviceCode.trim().toUpperCase(),
  groupId: v.groupId,
  departmentId: v.departmentId,
  gstRateBps: toHundredths(v.gst),
  sortOrder: Number(v.sortOrder || 0),
  turnaround: orNull(v.turnaround),
  description: orNull(v.description),
  inclusions: v.inclusions.split("\n").map((line) => line.trim()).filter(Boolean),
});

// ---- Pricing plans tab ----

export const BASIS_LABELS = {
  FLAT: "Flat fee",
  PER_MARKETPLACE: "Price per marketplace",
  PER_SKU: "Price per SKU, per marketplace",
  GMV_COMMISSION: "Commission on monthly sales",
};

export const BILLING_LABELS = { ONE_TIME: "One-time", MONTHLY: "Monthly" };

// "above ₹3 crore" is stored as ₹3 crore + 1 paisa, so exactly ₹3 crore stays in the slab before
const slabStart = ({ mode, amount }) => Number(amount) * 100 + (mode === "above" ? 1 : 0);

export const planSchema = z.object({
  name: z.string().trim().min(1, "Enter the plan name."),
  code,
  description: z.string(),
  basis: z.enum(["FLAT", "PER_MARKETPLACE", "PER_SKU", "GMV_COMMISSION"]),
  billingCycle: z.enum(["ONE_TIME", "MONTHLY"]),
  termMonths: whole,
  deposit: price,
  sortOrder: whole,
  rates: z.array(z.object({
    segmentId: z.string().nullable(),
    label: z.string(),
    price: z.string().trim(),
    turnaround: z.string(),
  })),
  slabs: z.array(z.object({
    mode: z.enum(["from", "above"]),
    amount: z.string().trim(),
    percent: z.string().trim(),
  })),
// Prices and slabs are checked below, and only the ones the chosen pricing type shows:
// a mistake in a hidden field must not block saving
}).superRefine((v, ctx) => {
  const need = (bad, path, message) => bad && ctx.addIssue({ code: "custom", path, message });
  const months = Number(v.termMonths);

  need(v.billingCycle === "MONTHLY" && !(months >= 1 && months <= 120), ["termMonths"], "Enter 1 to 120 months.");

  if (v.basis !== "GMV_COMMISSION") {
    const rows = ratesInUse(v);
    need(rows.every((rate) => !rate.price), ["rates", 0, "price"], "Enter at least one price.");
    v.rates.forEach((rate, i) => {
      if (!rows.includes(rate)) return;
      need(!price.safeParse(rate.price).success, ["rates", i, "price"], "Enter an amount above 0, with up to 2 decimals.");
      need(!rate.price && rate.turnaround.trim(), ["rates", i, "price"], "Enter the price too.");
      need(rate.turnaround.trim().length > 200, ["rates", i, "turnaround"], "Keep this under 200 characters.");
    });
    return;
  }

  need(!v.slabs.length, ["slabs"], "Add at least one commission slab.");
  need(v.slabs.length && !v.slabs.some((s) => s.mode === "from" && Number(s.amount) === 0 && s.amount !== ""),
    ["slabs"], "One slab must start from ₹0.");
  const seen = new Set();
  v.slabs.forEach((slab, i) => {
    need(!/^\d{1,13}$/.test(slab.amount), ["slabs", i, "amount"], "Enter whole rupees.");
    need(slab.percent === "" || !percent.safeParse(slab.percent).success, ["slabs", i, "percent"], "Enter 0 to 100, with up to 2 decimals.");
    const amount = Number(slab.amount);
    need(slab.amount !== "" && seen.has(amount), ["slabs", i, "amount"], "Another slab starts at this amount.");
    seen.add(amount);
  });
});

// A flat fee uses only the default row; the segment rows are ignored
export const ratesInUse = ({ basis, rates }) =>
  basis === "FLAT" ? rates.filter((rate) => rate.segmentId === null) : rates;

export const emptySlab = { mode: "from", amount: "", percent: "" };

// One row for the default price, then one per segment the service offers
const rateRows = (service, plan) => {
  const segments = new Map(service.marketplaces.map(({ segment }) => [segment.id, segment.name]));
  for (const { segmentId } of plan?.rates ?? []) {
    // Priced before, but its marketplaces are no longer ticked
    if (segmentId && !segments.has(segmentId)) segments.set(segmentId, "Segment no longer offered");
  }
  return [[null, "Default price"], ...segments].map(([segmentId, label]) => {
    const rate = plan?.rates.find((item) => item.segmentId === segmentId);
    return { segmentId, label, price: fromHundredths(rate?.unitAmount), turnaround: rate?.turnaround ?? "" };
  });
};

export const planToFormValues = (service, plan) => ({
  name: plan?.name ?? "",
  code: plan?.code ?? "",
  description: plan?.description ?? "",
  basis: plan?.basis ?? (service.needsMarketplaces ? "PER_MARKETPLACE" : "FLAT"),
  billingCycle: plan?.billingCycle ?? "ONE_TIME",
  termMonths: plan?.termMonths ? String(plan.termMonths) : "",
  deposit: fromHundredths(plan?.depositAmount),
  sortOrder: String(plan?.sortOrder ?? service.pricingPlans.length),
  rates: rateRows(service, plan),
  slabs: plan?.commissionSlabs.length
    ? plan.commissionSlabs.map(({ minMonthlyGmv, commissionBps }) => ({
        mode: minMonthlyGmv % 100 === 1 ? "above" : "from",
        amount: String(Math.floor(minMonthlyGmv / 100)),
        percent: fromHundredths(commissionBps),
      }))
    : [{ mode: "from", amount: "0", percent: "" }],
});

export const planToPayload = (v) => {
  const commission = v.basis === "GMV_COMMISSION";
  return {
    name: v.name.trim(),
    code: v.code.trim().toUpperCase(),
    description: orNull(v.description),
    basis: v.basis,
    billingCycle: v.billingCycle,
    termMonths: v.billingCycle === "MONTHLY" ? Number(v.termMonths) : null,
    depositAmount: toHundredths(v.deposit),
    sortOrder: Number(v.sortOrder || 0),
    rates: commission ? [] : ratesInUse(v).filter((rate) => rate.price).map((rate) => ({
      segmentId: rate.segmentId,
      unitAmount: toHundredths(rate.price),
      turnaround: orNull(rate.turnaround),
    })),
    commissionSlabs: commission ? v.slabs.map((slab) => ({
      minMonthlyGmv: slabStart(slab),
      commissionBps: toHundredths(slab.percent),
    })) : [],
  };
};
