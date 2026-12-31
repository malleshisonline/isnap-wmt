import { ChartNoAxesColumnIncreasing, CircleCheck, Package } from "lucide-react";
import ProgressBar from "../../../../components/ui/ProgressBar";

function Tile({ icon: Icon, label, value, children }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-line bg-surface px-4 py-2 shadow-sm xl:px-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
        <Icon size={24} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-5 text-ink">{label}</p>
        <div className="flex items-center gap-5">
          <p className="text-xl font-bold leading-6 text-ink">{value}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export default function ProgressSummary({ serviceCount, overall }) {
  return (
    <div className="grid gap-2.5 md:grid-cols-3">
      <Tile icon={Package} label="Services selected" value={serviceCount} />
      <Tile icon={CircleCheck} label="Tasks completed" value={`${overall.completed} / ${overall.total}`} />
      <Tile icon={ChartNoAxesColumnIncreasing} label="Overall progress" value={`${overall.progress}%`}>
        <div className="flex-1 text-xs text-ink"><ProgressBar value={overall.progress} label="Overall progress" /></div>
      </Tile>
    </div>
  );
}
