import Badge from "../../../tasks/components/Badge";

export default function StatusPill({ label, className }) {
  return (
    <Badge
      className={`border border-current/25 leading-4 ${className}`}
      label={<span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-current" />{label}</span>}
    />
  );
}
