import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

// `compact` has less space, for the seller dashboard that must fit in one window
export default function DashboardCard({ title, icon: Icon, viewAllTo, compact = false, iconClassName = "text-[#3fa535]", className = "", children }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-surface shadow-sm ${compact ? "p-4" : "p-5"} ${className}`}>
      <div className={`flex items-center gap-2.5 ${compact ? "mb-3" : "mb-4"}`}>
        <Icon size={compact ? 22 : 20} className={`shrink-0 ${iconClassName}`} aria-hidden="true" />
        <h2 className={`${compact ? "text-lg font-bold leading-6" : "text-base font-semibold"} text-ink`}>{title}</h2>
        {viewAllTo && (
          <Link
            to={viewAllTo}
            aria-label={`View all: ${title}`}
            className="ml-auto inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-[#268b1a] hover:underline dark:text-green-400"
          >
            View All <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
