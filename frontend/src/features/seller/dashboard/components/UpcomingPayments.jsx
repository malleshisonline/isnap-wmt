import { CalendarDays, CircleCheck, CreditCard, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import DashboardCard from "../../../dashboard/components/DashboardCard";
import { billDay } from "../../bills/schemas/billSchema";
import { formatPaise } from "../../onBoarding/schemas/serviceSelectionSchema";
import CardState from "./CardState";

// due: unpaid bills, the one to pay first in front
export default function UpcomingPayments({ query, due, className }) {
  const [next, ...others] = due;

  return (
    <DashboardCard compact title="Upcoming Payments" icon={Wallet} viewAllTo="/seller/bills" className={className}>
      <CardState query={query} name="your payments">
        {next ? (
          <div className="flex min-h-32 flex-col gap-3 rounded-xl bg-[#e8f5e8] px-4 py-2 sm:flex-row sm:items-center dark:bg-field">
            <div className="shrink-0">
              <p className="text-2xl font-bold leading-tight text-ink">{formatPaise(next.totalAmount)}</p>
              <p className="mt-1.5 text-xs text-muted">{next.isOverdue ? "Overdue since" : "Due on"}</p>
              <p className={`mt-0.5 flex items-center gap-2 text-base font-bold ${next.isOverdue ? "text-red-700" : "text-ink"}`}>
                <CalendarDays size={18} className={next.isOverdue ? "" : "text-[#268b1a] dark:text-green-400"} aria-hidden="true" />
                {billDay(next.dueDate)}
              </p>
            </div>
            <div className="min-w-0 flex-1 border-line max-sm:border-t max-sm:pt-3 sm:self-stretch sm:border-l sm:border-[#7da083] sm:pl-4">
              <p className="text-xs text-muted">For Services</p>
              <ul className="mt-1 space-y-0.5 text-sm font-bold text-ink">
                {next.services.map((name) => <li key={name} className="break-words">{name}</li>)}
              </ul>
              {others.length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  +{others.length} more {others.length === 1 ? "bill" : "bills"}: {formatPaise(others.reduce((sum, bill) => sum + bill.totalAmount, 0))}
                </p>
              )}
            </div>
            <Link to="/seller/bills" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0f3a22] px-4 text-sm font-semibold text-white hover:bg-[#14502f]">
              <CreditCard size={18} aria-hidden="true" /> View Details
            </Link>
          </div>
        ) : (
          <div className="grid min-h-32 place-items-center rounded-xl bg-[#e8f5e8] p-3 text-center dark:bg-field">
            <div>
              <CircleCheck size={28} className="mx-auto text-[#268b1a] dark:text-green-400" aria-hidden="true" />
              <p className="mt-1 font-bold text-ink">No payments due</p>
              <p className="mt-1 text-sm text-muted">Your next monthly bill will appear here.</p>
            </div>
          </div>
        )}
      </CardState>
    </DashboardCard>
  );
}
