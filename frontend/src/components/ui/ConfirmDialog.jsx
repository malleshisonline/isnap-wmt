import { useEffect, useId, useRef } from "react";

// Use for actions that are hard to undo. Focus starts on Cancel, the safe choice.
export default function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  pendingLabel = "Please wait...",
  tone = "danger", // "danger" | "primary"
  pending = false,
  error,
  onConfirm,
  onCancel,
  children, // extra content below the description, such as an input
}) {
  const id = useId();
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  // Focus once, when the dialog opens.
  useEffect(() => cancelRef.current?.focus(), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !pending) return onCancel();
      if (e.key !== "Tab") return;
      // keep focus inside the dialog
      const items = [...document.querySelectorAll("[data-dialog] input, [data-dialog] select, [data-dialog] button:not(:disabled)")];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first) return;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, onCancel]);

  const confirmColor = tone === "danger" ? "bg-red-600 hover:bg-red-700" : "bg-[#2fb81b] hover:bg-[#28a117]";

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4" onClick={() => !pending && onCancel()}>
      <div
        data-dialog
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-desc`}
        className="w-full max-w-md rounded-lg bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={`${id}-title`} className="text-lg font-semibold text-ink">{title}</h2>
        <p id={`${id}-desc`} className="mt-2 text-sm text-muted">{description}</p>
        {children}
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button ref={cancelRef} type="button" disabled={pending} onClick={onCancel} className="h-11 cursor-pointer rounded-md border border-line bg-field px-5 text-sm text-ink disabled:opacity-50">
            {cancelLabel}
          </button>
          <button ref={confirmRef} type="button" disabled={pending} onClick={onConfirm} className={`h-11 cursor-pointer rounded-md px-5 text-sm text-white disabled:cursor-wait disabled:opacity-60 ${confirmColor}`}>
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}