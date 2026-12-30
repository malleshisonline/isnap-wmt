import { Link } from "react-router-dom";

const WIDTH = 96;
const HEIGHT = 36;
const PAD = 5;

function Sparkline({ days, color }) {
  const max = Math.max(...days, 1);
  const points = days.map((value, i) => [
    PAD + (i * (WIDTH - 2 * PAD)) / (days.length - 1),
    HEIGHT - PAD - (value / max) * (HEIGHT - 2 * PAD),
  ]);
  const line = points.map((p) => p.join(",")).join(" ");
  const [endX, endY] = points.at(-1);
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-9 w-24" aria-hidden="true">
      <polygon points={`${PAD},${HEIGHT - PAD} ${line} ${WIDTH - PAD},${HEIGHT - PAD}`} fill={color} opacity=".1" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={endX} cy={endY} r="4" fill={color} stroke="var(--surface)" strokeWidth="2" />
    </svg>
  );
}

// days: one number per day for the last 7 days, today last. `activity` says what they count.
export default function StatTile({ icon: Icon, label, value, color, days, activity, to }) {
  const week = days.reduce((sum, n) => sum + n, 0);
  return (
    <Link
      to={to}
      title={`Last 7 days, oldest first: ${days.join(", ")}`}
      className="flex min-w-0 items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:border-[#3fa535]"
    >
      <span className="grid size-13 shrink-0 place-items-center rounded-full" style={{ backgroundColor: `${color}26` }}>
        <span className="grid size-9 place-items-center rounded-full text-white" style={{ backgroundColor: color }}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-tight text-ink">{value}</span>
        <span className="block text-sm text-ink">{label}</span>
      </span>
      <span className="ml-auto flex shrink-0 flex-col items-end gap-0.5">
        <Sparkline days={days} color={color} />
        <span className="whitespace-nowrap text-[11px] text-muted">{week} {activity} in 7 days</span>
      </span>
    </Link>
  );
}
