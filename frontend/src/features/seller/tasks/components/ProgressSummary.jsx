import { ChartNoAxesColumnIncreasing, CircleCheck, Package } from "lucide-react";
import ProgressBar from "../../../../components/ui/ProgressBar";
import StatCard from "../../../../components/ui/StatCard";

export default function ProgressSummary({ serviceCount, overall }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <StatCard icon={Package} label="Services selected" value={String(serviceCount)} />
      <StatCard icon={CircleCheck} label="Tasks completed" value={`${overall.completed} / ${overall.total}`} />
      <StatCard icon={ChartNoAxesColumnIncreasing} label="Overall progress">
        <div className="mt-2 text-base font-bold text-ink"><ProgressBar value={overall.progress} label="Overall progress" /></div>
      </StatCard>
    </div>
  );
}
