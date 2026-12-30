import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function DashboardCard({ title, icon: Icon, viewAllTo, className = "", children }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-center gap-2.5">
        <Icon size={20} className="shrink-0 text-[#3fa535]" aria-hidden="true" />
        <h2 className="text-base font-semibold text-ink">{title}</h2>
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
