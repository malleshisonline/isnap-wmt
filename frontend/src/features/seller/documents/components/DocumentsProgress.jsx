import { CircleCheck, Clock, Mail, Phone } from "lucide-react";

function Contact({ icon: Icon, label, value }) {
  return (
    <div className="flex min-w-0 items-center gap-3 @4xl:border-l @4xl:border-line @4xl:pl-6">
      <Icon size={20} className="shrink-0 text-ink" aria-hidden="true" />
      <div className="min-w-0">
        <dd className="break-all text-sm font-semibold text-ink">{value}</dd>
        <dt className="text-xs text-muted">{label}</dt>
      </div>
    </div>
  );
}

export default function DocumentsProgress({ completed, total, details }) {
  const Icon = completed ? CircleCheck : Clock;
  return (
    <section aria-label="Progress" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 @4xl:flex-row @4xl:items-center @4xl:gap-6 @4xl:px-6">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-3">
        <Icon size={32} className={`shrink-0 ${completed ? "text-[#3fa535]" : "text-muted"}`} aria-hidden="true" />
        <p className="font-semibold text-ink">{completed} of {total} documents completed</p>
        <div
          role="progressbar"
          aria-label="Documents completed"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completed}
          className="h-2.5 min-w-32 flex-1 basis-40 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-[#3fa535] transition-[width]" style={{ width: `${(completed / total) * 100}%` }} />
        </div>
      </div>
      <dl className="flex flex-col gap-4 @lg:flex-row @lg:gap-6">
        <Contact icon={Phone} label="Mobile Number" value={details.mobileNumber} />
        <Contact icon={Mail} label="Email Address" value={details.contactEmail} />
      </dl>
    </section>
  );
}
