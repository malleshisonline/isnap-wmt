import { Menu } from "lucide-react";
import NotificationBell from "../../features/notifications/components/NotificationBell";
import UserMenu from "./UserMenu";

export default function Topbar({ onMenu }) {
  return (
    <header className="flex h-17 shrink-0 items-center gap-4 border-b border-line bg-surface px-4 text-ink sm:gap-6 sm:px-8">
      <button type="button" onClick={onMenu} aria-label="Toggle menu" className="shrink-0 cursor-pointer">
        <Menu size={30} />
      </button>
      <p className="hidden min-w-0 truncate border-l border-muted pl-6 text-lg md:block xl:text-xl">
        Welcome to <b className="text-[#268b1a] dark:text-green-400">iSnap</b> Task Management System
      </p>
      <div className="ml-auto flex min-w-0 shrink-0 items-center gap-7">
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
