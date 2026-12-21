import { useMutationState } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

const DEFAULT_MESSAGE = "Saving details, this may take some time…";
// Wait a little before showing, so quick saves don't flash a popup
const SHOW_AFTER_MS = 800;

// Small popup shown while any save (mutation) is taking longer than usual.
// A mutation can set meta.pendingMessage to show a more specific message.
export default function PendingToast() {
  const pendingMessages = useMutationState({
    filters: { status: "pending" },
    select: (mutation) => mutation.options.meta?.pendingMessage ?? null,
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

  if (!isPending || !delayPassed) return null;

  const message = pendingMessages.find(Boolean) ?? DEFAULT_MESSAGE;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 left-4 z-50 flex items-center gap-3 rounded-xl border border-line border-l-4 border-l-[#3fa535] bg-surface px-4 py-3 text-sm text-ink shadow-lg sm:left-auto sm:max-w-sm"
    >
      <Loader2 size={18} className="shrink-0 animate-spin text-[#3fa535]" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
