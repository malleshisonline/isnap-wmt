export default function ProgressBar({ value, label = "Progress" }) {
  return (
    <span className="flex items-center gap-3">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 flex-1 overflow-hidden rounded-full bg-line"
      >
        <span className="block h-full rounded-full bg-[#2fb81b]" style={{ width: `${value}%` }} />
      </span>
      {value}%
    </span>
  );
}
