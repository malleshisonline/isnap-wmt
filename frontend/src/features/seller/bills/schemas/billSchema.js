import { z } from "zod";

// GET /seller-portal/bills. Money is in paise; period and due dates are plain days (UTC midnight).
export const billsSchema = z.array(z.object({
  id: z.string(),
  number: z.number(),
  periodStart: z.string(),
  periodEnd: z.string(),
  dueDate: z.string(),
  amount: z.number(),
  gstAmount: z.number(),
  totalAmount: z.number(),
  status: z.enum(["DUE", "PAID", "CANCELLED"]),
  isOverdue: z.boolean(),
  paidAt: z.string().nullable(),
  paymentId: z.string().nullable(),
  services: z.array(z.string()),
  lines: z.array(z.object({ id: z.string(), description: z.string(), amount: z.number() })),
}));

export const billDay = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const billStatus = ({ status, isOverdue }) => {
  if (isOverdue) return { label: "Overdue", className: "bg-red-100 text-red-700" };
  return {
    DUE: { label: "Due", className: "bg-amber-100 text-amber-800" },
    PAID: { label: "Paid", className: "bg-green-100 text-green-800" },
    CANCELLED: { label: "Cancelled", className: "bg-gray-100 text-gray-700" },
  }[status];
};
