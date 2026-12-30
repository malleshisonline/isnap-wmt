import { Menu, Moon, Search, Settings,Sun } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import NotificationBell from "../../features/notifications/components/NotificationBell";
import { useAuth } from "../../features/auth/context/AuthContext";
import { useTheme } from "../../app/providers/ThemeProvider";
import { ROLE_LABELS } from "../../config/roleLabels";

export default function Topbar({ onMenu }) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";

  return (
    <header className="flex h-20 shrink-0 items-center gap-4 bg-white px-5">
      <button onClick={onMenu} aria-label="Toggle menu" className="cursor-pointer">
        <Menu />
      </button>
      <p className="truncate text-lg text-gray-700 md:text-2xl">
        Welcome to, <span className="text-[#3fa535]">iSnap Task Management System</span>
      </p>
      <label className="ml-auto hidden items-center rounded-md border border-gray-200 bg-gray-50 px-3 xl:flex">
        <input type="search" placeholder="Search" aria-label="Search" className="h-10 w-44 bg-transparent text-sm outline-none" />
        <Search size={16} />
      </label>
     <div className="ml-auto flex items-center gap-4 text-muted xl:ml-0">
        <button
          onClick={toggleTheme}
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          aria-pressed={dark}
          className="cursor-pointer"
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <NotificationBell />
        <Settings size={20} />
        <div className="flex items-center gap-2">
          {user.role === "SELLER"
            ? <Avatar src={user.brandLogoUrl} name={user.name} logo />
            : <Avatar src={user.profilePhotoUrl} name={user.name} />}
          <span
            aria-label={`Logged in as ${ROLE_LABELS[user.role] ?? user.role}`}
            className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-[#268b1a]"
          >
            {ROLE_LABELS[user.role] ?? user.role}
          </span>
        </div>
      </div>
    </header>
  );
}