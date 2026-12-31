import { X } from "lucide-react";
import { useEffect } from "react";

// icon, subtitle and badge fill out the header; footer stays visible while the content scrolls
export default function Drawer({ title, icon: Icon, subtitle, badge, footer, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex h-full w-full max-w-[780px] flex-col bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="flex min-w-0 items-center gap-4">
            {Icon && (
              <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-green-100 text-green-700 sm:grid">
                <Icon size={24} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="break-words text-xl font-semibold text-gray-800">{title}</h2>
              {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
            </div>
          </div>
          {badge && <div className="ml-auto shrink-0">{badge}</div>}
          <button onClick={onClose} aria-label="Close" className="grid shrink-0 size-9 cursor-pointer place-items-center rounded-full bg-gray-100">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
      </aside>
    </div>
  );
}