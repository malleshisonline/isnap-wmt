import { useEffect, useRef } from "react";
import { playSoundFor } from "../utils/sound";

// Plays once when something new arrives. Notifications already there when the page opens are silent.
export function useNotificationSound(items) {
  const newestSeen = useRef(null);

  useEffect(() => {
    if (!items) return;
    const newest = items[0];
    const time = newest ? new Date(newest.createdAt).getTime() : 0;
    if (newestSeen.current !== null && time > newestSeen.current && !newest.readAt) playSoundFor(newest.id);
    newestSeen.current = Math.max(time, newestSeen.current ?? 0);
  }, [items]);
}
