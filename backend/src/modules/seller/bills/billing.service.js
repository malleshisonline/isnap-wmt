// Creates monthly bills and queues reminders. Safe to run as often as you like. Money is in paise.
import { prisma } from "../../../config/db.js";
import { notify } from "../../shared/notifications/notifications.service.js";
import { billTitle } from "./bill.emails.js";
import { addDays, addMonths, daysBetween, toBillingDay } from "./bill.dates.js";

const DUE_DAYS = 7; // days the seller has to pay after the bill is issued
const REMIND_BEFORE_DAYS = 3;

// The order's frozen monthly charges that still apply in month `number` of the term
export const linesFor = (items, number) =>
  items
    .filter((item) => item.termMonths == null || number <= item.termMonths)
    .flatMap((item) => item.charges.filter((line) => line.type === "MONTHLY"));

export const presentBill = (bill, now = new Date()) => ({
  id: bill.id,
  number: bill.number,
  periodStart: bill.periodStart,
  periodEnd: bill.periodEnd,
  dueDate: bill.dueDate,
  amount: bill.amount,
  gstAmount: bill.gstAmount,
  totalAmount: bill.totalAmount,
  status: bill.status,
  isOverdue: bill.status === "DUE" && bill.dueDate < toBillingDay(now),
  paidAt: bill.paidAt,
});

// Only the current month is billed, so a seller who was suspended is not charged for those months
async function issueBills(now, sellerProfileId) {
  const today = toBillingDay(now);
  const orders = await prisma.serviceOrder.findMany({
    where: {
      ...(sellerProfileId && { sellerProfileId }),
      status: "AGREED",
      items: { some: { charges: { some: { type: "MONTHLY" } } } },
      sellerProfile: { user: { accountStatus: "ACTIVE" }, onboarding: { status: "COMPLETED" } },
    },
    include: {
      items: { include: { charges: true } },
      sellerProfile: { select: { onboarding: { select: { completedAt: true } } } },
    },
  });

  const bills = orders.flatMap((order) => {
    // Billing starts the day the seller finishes onboarding
    const start = toBillingDay(order.sellerProfile.onboarding.completedAt);
    let number = 1;
    while (addMonths(start, number) <= today) number += 1;

    const lines = linesFor(order.items, number);
    if (!lines.length) return []; // the term is over
    const amount = Number(lines.reduce((sum, line) => sum + line.amount, 0n));
    const gstAmount = Number(lines.reduce((sum, line) => sum + line.gstAmount, 0n));
    return [{
      sellerProfileId: order.sellerProfileId,
      orderId: order.id,
      number,
      periodStart: addMonths(start, number - 1),
      periodEnd: addDays(addMonths(start, number), -1),
      dueDate: addDays(today, DUE_DAYS),
      amount,
      gstAmount,
      totalAmount: amount + gstAmount,
    }];
  });
  // The unique (orderId, number) skips months that already have a bill
  const { count } = await prisma.monthlyBill.createMany({ data: bills, skipDuplicates: true });
  return count;
}

function reminderStage(daysLeft) {
  if (daysLeft < 0) return "overdue";
  if (daysLeft === 0) return "due";
  return daysLeft <= REMIND_BEFORE_DAYS ? "soon" : "issued";
}

async function queueReminders(now, sellerProfileId) {
  const today = toBillingDay(now);
  const bills = await prisma.monthlyBill.findMany({
    where: {
      ...(sellerProfileId && { sellerProfileId }),
      status: "DUE",
      sellerProfile: { user: { accountStatus: "ACTIVE" } },
    },
    select: { id: true, dueDate: true, totalAmount: true, sellerProfile: { select: { user: { select: { id: true, email: true } } } } },
  });
  const staged = bills.map((bill) => ({ ...bill, stage: reminderStage(daysBetween(today, bill.dueDate)) }));
  const overdue = staged.filter((bill) => bill.stage === "overdue");
  const admins = overdue.length
    ? await prisma.user.findMany({ where: { role: "ADMIN", accountStatus: "ACTIVE" }, select: { id: true, email: true } })
    : [];

  // Once per stage; once a day while overdue
  const keyOf = ({ id, stage }) =>
    `bill:${id}:${stage}${stage === "overdue" ? `:${today.toISOString().slice(0, 10)}` : ""}`;

  await notify(staged.map((bill) => ({
    userId: bill.sellerProfile.user.id,
    type: "BILL_REMINDER",
    title: billTitle(bill.stage, bill),
    body: "Open Monthly Bills to see the details and pay online.",
    path: "bills",
    dedupeKey: keyOf(bill),
  })));

  const { count } = await prisma.emailOutbox.createMany({
    data: [
      ...staged.map(({ id, stage, sellerProfile }) => ({
        to: sellerProfile.user.email,
        template: "BILL_REMINDER",
        data: { billId: id, stage },
        dedupeKey: keyOf({ id, stage }),
      })),
      ...overdue.flatMap(({ id }) => admins.map((admin) => ({
        to: admin.email,
        template: "BILL_OVERDUE_ADMIN",
        data: { billId: id },
        dedupeKey: `bill:${id}:admin:${admin.id}`,
      }))),
    ],
    skipDuplicates: true,
  });
  return count;
}

// Without sellerProfileId it covers every seller
export async function runBilling(now = new Date(), sellerProfileId) {
  const issued = await issueBills(now, sellerProfileId);
  const reminders = await queueReminders(now, sellerProfileId);
  return { issued, reminders };
}
