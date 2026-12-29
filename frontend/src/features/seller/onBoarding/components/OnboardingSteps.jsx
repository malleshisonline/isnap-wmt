import { Check, CreditCard, FileText, LockKeyhole } from "lucide-react";

export const STEPS = [
  ["business-info", "Business Information"],
  ["services", "Select Services"],
  ["contract", "Review & Sign Contract", FileText],
  ["payment", "Payment", CreditCard],
  ["password", "Set Password", LockKeyhole],
];

// current: the page being shown. reached: the step the backend status points to.
export default function OnboardingSteps({ current, reached }) {
  const progress = STEPS.findIndex(([path]) => path === reached);

  return (
    <ol className="flex gap-4 overflow-x-auto md:flex-col md:gap-0">
      {STEPS.map(([path, label, Icon], i) => {
        const active = path === current;
        const done = !active && i < progress;
        return (
          <li key={path} aria-current={active ? "step" : undefined} className={`relative flex shrink-0 items-center gap-3 rounded-xl p-3 md:min-h-24 ${active ? "bg-green-50" : ""}`}>
            {i < STEPS.length - 1 && (
              <span aria-hidden="true" className={`absolute left-[31px] top-[68px] hidden h-12 w-0.5 md:block ${done ? "bg-[#268b1a]" : "bg-line"}`} />
            )}
            <span className={`z-10 grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${done ? "bg-[#268b1a] text-white" : active ? "bg-[#14461a] text-white" : "border border-line bg-field text-muted"}`}>
              {done ? <Check size={18} /> : !active && Icon ? <Icon size={18} /> : i + 1}
            </span>
            <span>
              <span className="block text-sm font-semibold text-ink">{label}</span>
              <span className={`block text-xs ${done ? "text-[#268b1a]" : "text-muted"}`}>
                {done ? "Completed" : active ? "In Progress" : "Pending"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
