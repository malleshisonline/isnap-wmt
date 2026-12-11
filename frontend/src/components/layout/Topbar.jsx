import { Bell, CircleUserRound, Menu, Moon, Search, Settings } from "lucide-react";
import { useAuth } from "../../features/auth/context/AuthContext";

export default function Topbar({ onMenu }) {
  const { user } = useAuth();

  return (
    <header className="flex h-20 shrink-0 items-center gap-4 bg-white px-5">
      <button onClick={onMenu} aria-label="Toggle menu" className="cursor-pointer">
        <Menu />
      </button>
      <p className="truncate text-lg text-gray-700 md:text-2xl">
        Welcome to, <span className="text-[#3fa535]">ISNAP Task Management System</span>
      </p>
      <label className="ml-auto hidden items-center rounded-md border border-gray-200 bg-gray-50 px-3 xl:flex">
        <input type="search" placeholder="Search" aria-label="Search" className="h-10 w-44 bg-transparent text-sm outline-none" />
        <Search size={16} />
      </label>
      <div className="ml-auto flex items-center gap-4 text-gray-600 xl:ml-0">
        <Moon size={20} />
        <Bell size={20} />
        <Settings size={20} />
        <CircleUserRound size={32} aria-label={user.name} />
      </div>
    </header>
  );
}