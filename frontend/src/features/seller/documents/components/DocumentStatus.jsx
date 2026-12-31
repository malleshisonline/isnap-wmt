import { CircleCheck, Clock } from "lucide-react";

export default function DocumentStatus({ complete }) {
  const Icon = complete ? CircleCheck : Clock;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${complete ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
      <Icon size={14} aria-hidden="true" /> {complete ? "Uploaded" : "Pending"}
    </span>
  );
}
