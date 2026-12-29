import { useMutationState } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Loader2, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { dismissToast, getToasts, subscribeToToasts } from "../../lib/toast";

const OFFLINE_MESSAGE = "You're offline. This will be sent when your connection is back.";
const DEFAULT_MESSAGE = "Saving details, this may take some time…";
// Wait a little before showing, so quick saves don't flash a popup
const SHOW_AFTER_MS = 800;

const box =
  "pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-line border-l-4 bg-surface px-4 py-3 text-sm text-ink shadow-lg";
const STYLES = {
  success: { Icon: CircleCheck, border: "border-l-[#3fa535]", color: "text-[#3fa535]" },
  error: { Icon: CircleAlert, border: "border-l-red-500", color: "text-red-500" },
};

// The app's one toast area. It shows:
// - "Saving…" while any mutation takes longer than usual (meta.pendingMessage changes the text)
// - success and error messages sent with toast.success() / toast.error()
// It is at the top so it never covers the Save buttons at the bottom of drawers.
export default function PendingToast() {
  const toasts = useSyncExternalStore(subscribeToToasts, getToasts);
  const pendingMessages = useMutationState({
    filters: { status: "pending" },
    // A mutation is paused while the browser has no connection
    select: ({ state, options }) => (state.isPaused ? OFFLINE_MESSAGE : options.meta?.pendingMessage ?? null),
  });
  const isPending = pendingMessages.length > 0;
  const [delayPassed, setDelayPassed] = useState(false);

  useEffect(() => {
    if (!isPending) return undefined;
    const timerId = window.setTimeout(() => setDelayPassed(true), SHOW_AFTER_MS);
    return () => {
      window.clearTimeout(timerId);
      setDelayPassed(false);
    };
  }, [isPending]);

  // The container is always on the page, so screen readers announce what is added to it
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto flex max-w-md flex-col items-center gap-2"
    >
      {isPending && delayPassed && (
        <div role="status" className={`${box} border-l-[#3fa535]`}>
          <Loader2 size={18} className="shrink-0 animate-spin text-[#3fa535]" aria-hidden="true" />
          <span>{pendingMessages.find(Boolean) ?? DEFAULT_MESSAGE}</span>
        </div>
      )}
      {toasts.map(({ id, type, message }) => {
        const { Icon, border, color } = STYLES[type];
        return (
          <div key={id} role={type === "error" ? "alert" : "status"} className={`${box} ${border}`}>
            <Icon size={18} className={`mt-px shrink-0 ${color}`} aria-hidden="true" />
            <span className="min-w-0 flex-1 break-words">{message}</span>
            <button type="button" onClick={() => dismissToast(id)} aria-label="Dismiss message" className="shrink-0 cursor-pointer text-muted">
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
