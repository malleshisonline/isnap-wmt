import { ChartNoAxesColumnIncreasing } from "lucide-react";
import { Link } from "react-router-dom";
import { LEAD_STATUSES } from "../../admin/leads/schemas/leadSchema";
import DashboardCard from "./DashboardCard";

const WIDTH = 220;
const ROW = 46;
const GAP = 3;
const SLOPE = 21; // how much each side narrows per row

// The funnel shows the order of the stages. Its widths are fixed; the numbers carry the values.
export default function LeadsPipeline({ counts, leadsPath, className }) {
  return (
    <DashboardCard title="Leads Pipeline" icon={ChartNoAxesColumnIncreasing} viewAllTo={leadsPath} className={className}>
      <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-5">
        <svg viewBox={`0 0 ${WIDTH} ${ROW * 4}`} className="w-52 shrink-0" aria-hidden="true">
          {LEAD_STATUSES.map(({ value, label, color }, i) => {
            const left = i * SLOPE;
            const y = i * ROW;
            const bottom = y + ROW - GAP;
            return (
              <g key={value}>
                <title>{`${label}: ${counts[value]}`}</title>
                <polygon
                  points={`${left},${y} ${WIDTH - left},${y} ${WIDTH - left - SLOPE + 3},${bottom} ${left + SLOPE - 3},${bottom}`}
                  fill={color}
                  stroke={color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <text x={WIDTH / 2} y={y + ROW / 2 + 5} textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff">
                  {counts[value]}
                </text>
              </g>
            );
          })}
        </svg>
        <ul className="min-w-40 flex-1 divide-y divide-line">
          {LEAD_STATUSES.map(({ value, label, color }) => (
            <li key={value}>
              <Link to={`${leadsPath}/${value.toLowerCase()}`} className="flex items-center gap-3 py-2.5 text-sm text-ink hover:underline">
                <span className="size-3 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                {label}
                <b className="ml-auto">{counts[value]}</b>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </DashboardCard>
  );
}
