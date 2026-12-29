import { Link } from "react-router-dom";
import { formatPaise } from "../../onBoarding/schemas/serviceSelectionSchema";
import { useBills } from "../hooks/useBills";
import { billDay } from "../schemas/billSchema";

// Dashboard reminder. Shows nothing when every bill is paid.
export default function DueBills() {
  const { data } = useBills();
  const due = (data ?? []).filter((bill) => bill.status === "DUE");
  if (!due.length) return null;

  const total = due.reduce((sum, bill) => sum + bill.totalAmount, 0);
  const overdue = due.some((bill) => bill.isOverdue);
  const oldest = due.at(-1); // the list is newest first

  return (
    <section aria-label="Monthly bill reminder" className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm text-ink ${overdue ? "border-red-300 bg-red-50" : "border-amber-300 bg-amber-50"}`}>
      <p>
        <b>{formatPaise(total)}</b> {overdue ? "is overdue. It was" : "is"} due on {billDay(oldest.dueDate)}
        {due.length > 1 && ` (${due.length} bills)`}.
      </p>
      <Link to="/seller/bills" className="inline-flex h-11 items-center rounded-md bg-[#14461a] px-5 font-semibold text-white hover:bg-[#103b16]">
        View and pay
      </Link>
    </section>
  );
}
