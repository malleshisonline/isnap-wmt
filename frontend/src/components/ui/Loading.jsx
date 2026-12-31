import { LoaderCircle } from "lucide-react";

// The app's one loading spinner: <Loading /> in a table, card or drawer, <Loading fullScreen /> for a whole
// screen. It appears after a short delay, so something that loads quickly doesn't flash.
export default function Loading({ label = "Loading...", fullScreen = false }) {
  return (
    <div role="status" className={`appear-late grid place-items-center text-sm text-muted ${fullScreen ? "min-h-dvh bg-page" : "p-6"}`}>
      <span className="flex flex-col items-center gap-3 text-center">
        <LoaderCircle size={fullScreen ? 44 : 30} className="animate-spin text-[#3fa535]" aria-hidden="true" />
        {label}
      </span>
    </div>
  );
}
