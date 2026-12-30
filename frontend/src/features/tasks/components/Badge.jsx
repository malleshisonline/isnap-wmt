export default function Badge({ label, className }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${className}`}>{label}</span>;
}
