import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const TONES = {
  green: {
    card: "border-green-200 bg-[#eaf7ea] dark:border-green-900 dark:bg-[#16281a]",
    badge: "bg-[#d3edd3] text-[#0f8a1f] dark:bg-green-950 dark:text-green-400",
    icon: "size-8 fill-[#0f8a1f] text-[#d3edd3] dark:text-green-950",
    label: "text-[#14461a] dark:text-green-200",
  },
  violet: {
    card: "border-violet-200 bg-[#f1ecfb] dark:border-violet-900 dark:bg-[#221c33]",
    badge: "bg-[#e0d6f7] text-[#4c2a9e] dark:bg-violet-950 dark:text-violet-300",
    icon: "",
    label: "text-[#3b2180] dark:text-violet-200",
  },
  blue: {
    card: "border-blue-200 bg-[#e8f3fd] dark:border-blue-900 dark:bg-[#14243a]",
    badge: "bg-[#cfe5fb] text-[#0b62c4] dark:bg-blue-950 dark:text-blue-300",
    icon: "size-7 fill-[#1769d2] text-[#cfe5fb] dark:text-blue-950",
    label: "text-[#0d3f7d] dark:text-blue-200",
  },
  orange: {
    card: "border-orange-200 bg-[#fef3e2] dark:border-orange-900 dark:bg-[#33240f]",
    badge: "bg-[#fde2bd] text-[#d9660a] dark:bg-orange-950 dark:text-orange-300",
    icon: "fill-current",
    label: "text-[#5c3206] dark:text-orange-200",
  },
};

// query: the TanStack query the value comes from, so a tile never shows 0 while it loads or after an error
export default function SummaryTile({ icon: Icon, tone, label, value, note, alert = false, to, query }) {
  const style = TONES[tone];
  const failed = query.isError && !query.data;
  return (
    <Link
      to={to}
      className={`flex min-w-0 items-center gap-3 rounded-2xl border px-3 py-2 shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#3fa535] ${style.card}`}
    >
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${style.badge}`}>
        <Icon size={24} className={style.icon} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        {query.isPending
          ? <span role="status" aria-label={`Loading ${label}`} className="mb-1 block h-6 w-16 animate-pulse rounded bg-black/10 dark:bg-white/10" />
          : <span className="block break-words text-xl font-bold leading-6 text-ink">{failed ? "–" : value}</span>}
        <span className={`block whitespace-nowrap text-sm leading-5 ${style.label}`}>{label}</span>
        {!query.isPending && (failed || note) && (
          <span className={`block whitespace-nowrap text-xs ${alert ? "font-semibold text-red-700" : "text-muted"}`}>
            {failed ? "Couldn't load" : note}
          </span>
        )}
      </span>
      <span className={`grid size-7 shrink-0 place-items-center rounded-full ${style.badge}`}>
        <ArrowRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}
