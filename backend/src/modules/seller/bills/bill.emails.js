// Texts of the billing emails. Called by the email worker with a row of EmailOutbox.
import { prisma } from "../../../config/db.js";
import { env } from "../../../config/env.js";
import { sendMail } from "../../../services/email.service.js";

const rupees = (paise) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (date) =>
  date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

const SUBJECTS = {
  issued: (bill) => `Your iSnap monthly bill of ${rupees(bill.totalAmount)}`,
  soon: (bill) => `Reminder: ${rupees(bill.totalAmount)} is due on ${day(bill.dueDate)}`,
  due: () => "Your iSnap monthly bill is due today",
  overdue: (bill) => `Overdue: your iSnap monthly bill of ${rupees(bill.totalAmount)}`,
};

// Also the title of the in-app notification
export const billTitle = (stage, bill) => SUBJECTS[stage](bill);

// Null when the bill was paid or cancelled after the email was queued: then nothing is sent
const findDueBill = async (id) => {
  const bill = await prisma.monthlyBill.findUnique({ where: { id }, include: { sellerProfile: true } });
  return bill?.status === "DUE" ? bill : null;
};

const facts = (bill) => [
  `Period: ${day(bill.periodStart)} to ${day(bill.periodEnd)}`,
  `Amount: ${rupees(bill.totalAmount)} (including GST of ${rupees(bill.gstAmount)})`,
  `Due date: ${day(bill.dueDate)}`,
];

export async function sendBillReminder({ to, data }) {
  const bill = await findDueBill(data.billId);
  if (!bill) return;
  await sendMail({
    to,
    subject: billTitle(data.stage, bill),
    text: [
      `Hello ${bill.sellerProfile.sellerName},`,
      "",
      data.stage === "overdue"
        ? "Your monthly bill has not been paid yet."
        : "Here are the details of your monthly bill.",
      "",
      ...facts(bill),
      "",
      "Log in to pay online:",
      `${env.clientUrl}/seller/bills`,
    ].join("\n"),
  });
}

export async function sendAdminOverdueEmail({ to, data }) {
  const bill = await findDueBill(data.billId);
  if (!bill) return;
  const name = bill.sellerProfile.businessName || bill.sellerProfile.sellerName;
  await sendMail({
    to,
    subject: `Overdue monthly bill: ${name}`,
    text: [`${name} has not paid a monthly bill.`, "", ...facts(bill), "", "The seller is reminded every day."].join("\n"),
  });
}
