import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useBasePath } from "../../auth/hooks/useBasePath";
import { useLatestNotifications, useMarkAllRead, useOpenNotification, useUnreadCount } from "../hooks/useNotifications";
import { useNotificationSound } from "../hooks/useNotificationSound";
import NotificationItem from "./NotificationItem";
import SoundToggle from "./SoundToggle";
import Loading from "../../../components/ui/Loading";

const CLOSE_DELAY_MS = 200; // the mouse may leave for a moment on its way to the pop-up

// Hovering opens the latest notifications; clicking opens the full page. A touch screen has
// no hover, so there a tap goes straight to the page.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const base = useBasePath();
  const { data, isPending, isError } = useLatestNotifications();
  useNotificationSound(data?.items);
  const openItem = useOpenNotification();
  const readAll = useMarkAllRead();
  const unread = useUnreadCount();

  const enter = (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    setOpen(true);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative" onPointerEnter={enter} onPointerLeave={leave}>
      <Link
        to={`${base}/notifications`}
        onClick={close}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative -m-2 grid size-9 place-items-center rounded-full transition-colors hover:bg-green-100 hover:text-[#268b1a] focus-visible:outline-2 focus-visible:outline-[#3fa535] dark:hover:bg-green-950 dark:hover:text-green-400"
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-0 top-0 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>

      {open && (
        // On a narrow window the pop-up uses the screen width instead of hanging from the bell
        <section aria-label="Latest notifications" className="fixed inset-x-3 top-15 z-30 overflow-hidden rounded-xl border border-line bg-surface shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-8 sm:w-96">
          <header className="flex items-center justify-between gap-3 border-b border-line py-1.5 pl-4 pr-2">
            <h2 className="mr-auto font-semibold text-ink">Notifications</h2>
            {unread > 0 && (
              <button type="button" disabled={readAll.isPending} onClick={() => readAll.mutate()} className="cursor-pointer text-sm font-semibold text-[#268b1a] dark:text-green-400">
                Mark all as read
              </button>
            )}
            <SoundToggle />
          </header>
          <div className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {isPending && <Loading />}
            {isError && !data && <p role="alert" className="p-4 text-sm text-red-600">Couldn't load notifications.</p>}
            {data?.items.length === 0 && <p className="p-6 text-center text-sm text-muted">You have no notifications.</p>}
            {data?.items.map((item) => (
              <NotificationItem key={item.id} item={item} onOpen={(picked) => { close(); openItem(picked); }} />
            ))}
          </div>
          <Link to={`${base}/notifications`} onClick={close} className="block border-t border-line px-4 py-3 text-center text-sm font-semibold text-[#268b1a] dark:text-green-400">
            View all
          </Link>
        </section>
      )}
    </div>
  );
}
