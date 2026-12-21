import { EllipsisVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// items: [{ label, onClick }]
export default function RowMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-9 cursor-pointer place-items-center text-muted">
        <EllipsisVertical size={16} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-10 mt-1 w-44 rounded-md border border-line bg-surface py-1 text-left shadow-lg">
          {items.map((item) => (
            <button key={item.label} role="menuitem" onClick={() => { setOpen(false); item.onClick(); }} className="block w-full cursor-pointer px-4 py-2 text-left text-sm text-ink hover:bg-hover">
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}