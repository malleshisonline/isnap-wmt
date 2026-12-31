// What a logged-in seller can see and do with their own monthly bills
import { prisma } from "../../../config/db.js";
import AppError from "../../../utils/ApiError.js";
import { confirmCheckout, startCheckout } from "../onboarding/payment.service.js";
import { linesFor, presentBill } from "./billing.service.js";

export async function listBills(userId) {
  const bills = await prisma.monthlyBill.findMany({
    where: { sellerProfile: { userId } },
    orderBy: { periodStart: "desc" },
    include: {
      order: { include: {
          items: {
            orderBy: [{ service: { sortOrder: "asc" } }, { id: "asc" }],
            include: { service: { select: { name: true } }, charges: { orderBy: { sortOrder: "asc" } } },
          },
        },
       },
      payments: { where: { status: "CAPTURED" }, select: { gatewayPaymentId: true } },
    },
  });
  return bills.map(({ order, payments, ...bill }) => ({
    ...presentBill(bill),
    paymentId: payments[0]?.gatewayPaymentId ?? null,
    // The services this bill is for. The lines have one entry for each marketplace.
    services: [...new Set(
      order.items.filter((item) => linesFor([item], bill.number).length).map((item) => item.serviceName ?? item.service.name),
    )],
    lines: linesFor(order.items, bill.number).map((line) => ({
      id: line.id,
      description: line.description,
      amount: Number(line.amount), // BigInt cannot be sent as JSON
    })),
  }));
}

// The seller is part of the query, so another seller's bill is simply not found
async function findOwnBill(userId, id) {
  const bill = await prisma.monthlyBill.findFirst({
    where: { id, sellerProfile: { userId } },
    include: {
      sellerProfile: true,
      order: { select: { agreements: { where: { status: "SIGNED" }, select: { id: true } } } },
    },
  });
  if (!bill) throw new AppError(404, "Bill not found");
  return bill;
}

export async function payBill(userId, id) {
  const bill = await findOwnBill(userId, id);
  if (bill.status !== "DUE") throw new AppError(409, "This bill is not due");
  return startCheckout({
    key: bill.id,
    amount: bill.totalAmount,
    target: { billId: bill.id, agreementId: bill.order.agreements[0].id },
    profile: bill.sellerProfile,
  });
}

export async function verifyBill(userId, id, input) {
  const bill = await findOwnBill(userId, id);
  return confirmCheckout(bill.id, input);
}
