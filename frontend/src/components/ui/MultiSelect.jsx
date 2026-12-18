import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// options: [{ value, label, hint?, disabled? }]   selected: array of values
export default function MultiSelect({
  id,
  options,
  selected,
  onChange,
  placeholder = "Select",
  emptyText = "No options available.",
  loading = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const byValue = new Map(options.map((o) => [o.value, o]));
  const q = query.trim().toLowerCase();
  const visible = options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q));
  const toggle = (value, disabled = false) => {
    if (disabled && !selected.includes(value)) return;
    onChange(
      selected.includes(value)
        ? selected.filter((selectedValue) => selectedValue !== value)
        : [...selected, value],
    );
  };

  return (
    <div ref={ref} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-12 w-full cursor-pointer items-center justify-between rounded-md border border-line bg-field px-4 text-sm text-ink focus:ring-2 focus:ring-[#3fa535] disabled:opacity-70"
      >
        <span className={selected.length ? "" : "text-muted"}>
          {loading ? "Loading..." : selected.length ? `${selected.length} selected` : placeholder}
        </span>
        <ChevronDown size={16} className={open ? "rotate-180" : ""} />
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-line bg-surface shadow-lg">
          <input
            type="search"
            aria-label="Search"
            placeholder="Search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full border-b border-line bg-field px-4 text-sm text-ink outline-none"
          />
          <ul className="max-h-56 overflow-y-auto">
            {visible.length === 0 && <li className="p-4 text-sm text-muted">{options.length ? "No matches." : emptyText}</li>}
            {visible.map((o) => (
              <li key={o.value}>
                <label className={`flex items-center gap-3 px-4 py-2 text-sm ${o.disabled ? "cursor-not-allowed text-muted opacity-60" : "cursor-pointer text-ink hover:bg-hover"}`}>
                  <input
                    type="checkbox"
                    checked={selected.includes(o.value)}
                    disabled={o.disabled && !selected.includes(o.value)}
                    onChange={() => toggle(o.value, o.disabled)}
                    className="size-4 accent-[#3fa535]"
                  />
                  <span>{o.label}</span>
                  {o.hint && <span className="text-muted">{o.hint}</span>}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {selected.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {selected.map((value) => (
            <li key={value} className="flex items-center gap-1 rounded-full border border-line bg-field py-1 pl-3 pr-1 text-xs text-ink">
              {byValue.get(value)?.label ?? value}
              <button
                type="button"
                aria-label={`Remove ${byValue.get(value)?.label ?? value}`}
                onClick={() => toggle(value)}
                className="grid size-5 cursor-pointer place-items-center rounded-full hover:bg-hover"
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}