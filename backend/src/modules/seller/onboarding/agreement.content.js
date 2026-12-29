// Builds the agreement text. Pure functions: no database access. Money is in paise.
import Handlebars from "handlebars";
import { summarise } from "./service-order.pricing.js";

const formatAmount = (paise) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(paise) / 100);

// 100000000 paise -> "₹10 lakh"
const shortAmount = (paise) => {
  const rupees = Math.floor(paise / 100);
  const text = (value) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  if (rupees >= 10_000_000) return `${text(rupees / 10_000_000)} crore`;
  if (rupees >= 100_000) return `${text(rupees / 100_000)} lakh`;
  return text(rupees);
};

// A slab runs until the next one starts. A start of "₹3 crore + 1 paisa" means "above ₹3 crore".
// Keep the wording the same as slabLabel in the frontend's serviceSelectionSchema.js.
export function slabLabel(slabs, index) {
  const from = Number(slabs[index].minMonthlyGmv);
  const next = slabs[index + 1] && Number(slabs[index + 1].minMonthlyGmv);
  const startsAbove = from % 100 === 1;
  if (next == null) return startsAbove ? `Above ${shortAmount(from)}` : `${shortAmount(from)} and above`;
  const nextIncluded = next % 100 === 1;
  if (from === 0) return `${nextIncluded ? "Up to" : "Below"} ${shortAmount(next)}`;
  return `${startsAbove ? "Above " : ""}${shortAmount(from)} to ${nextIncluded ? "" : "below "}${shortAmount(next)}`;
}

const itemName = ({ serviceName, planName }) =>
  planName && planName !== "Standard" ? `${serviceName} - ${planName}` : serviceName;

const termText = (months) => (months ? `${months} months` : null);

// The commercial terms of a confirmed order. Everything comes from the frozen order, not the catalogue.
function orderTerms(order) {
  const { oneTime, monthly, refundableDeposit, payableNow } = summarise(order.items);
  const rows = (type) =>
    order.items.flatMap((item) =>
      item.charges.filter((line) => line.type === type).map((line) => ({
        name: itemName(item),
        marketplace: line.orderItemMarketplace?.marketplace.name ?? null,
        quantity: line.quantity,
        rate: formatAmount(line.unitAmount),
        charge: formatAmount(line.amount),
        term: termText(item.termMonths),
      })),
    );
  const monthlyRows = rows("MONTHLY");

  return {
    oneTimeRows: rows("ONE_TIME"),
    subtotal: oneTime.amount,
    taxAmount: oneTime.gst,
    deposit: refundableDeposit,
    totalAmount: payableNow,
    monthly: monthlyRows.length
      ? {
          rows: monthlyRows,
          subtotal: formatAmount(monthly.amount),
          taxAmount: formatAmount(monthly.gst),
          totalAmount: formatAmount(monthly.total),
        }
      : null,
    commissions: order.items
      .filter((item) => item.commissionSlabs.length)
      .map((item) => ({
        name: itemName(item),
        marketplaces: item.marketplaces.map(({ marketplace }) => marketplace.name).join(", "),
        term: termText(item.termMonths),
        salesLabel: "Monthly sales (GMV) on each marketplace",
        slabs: item.commissionSlabs.map((slab, index) => ({
          label: slabLabel(item.commissionSlabs, index),
          percent: slab.commissionBps / 100,
        })),
      })),
  };
}

// order: a confirmed service order, loaded with ORDER_DETAILS
export function renderAgreement(body, profile, order, effectiveDate = new Date()) {
  const terms = orderTerms(order);
  const content = Handlebars.compile(body, { strict: true })({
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
    ...terms,
    subtotal: formatAmount(terms.subtotal),
    taxAmount: formatAmount(terms.taxAmount),
    deposit: terms.deposit ? formatAmount(terms.deposit) : null,
    totalAmount: formatAmount(terms.totalAmount),
  });
  return { content, totalAmount: terms.totalAmount };
}
