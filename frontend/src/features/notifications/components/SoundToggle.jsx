import { Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isSoundOn, setSoundOn, subscribeToSettings } from "../utils/sound";

export default function SoundToggle() {
  const on = useSyncExternalStore(subscribeToSettings, isSoundOn);
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button type="button" aria-pressed={on} aria-label="Notification sound" title={on ? "Sound is on" : "Sound is off"} onClick={() => setSoundOn(!on)} className="grid size-10 cursor-pointer place-items-center rounded-md text-muted hover:bg-hover hover:text-ink">
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
