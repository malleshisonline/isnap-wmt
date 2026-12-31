import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import { ROLE_LABELS } from "../../config/roleLabels";
import { useAuth } from "../../features/auth/context/AuthContext";
import { useBasePath } from "../../features/auth/hooks/useBasePath";
import { useLogout } from "../../features/auth/hooks/useLogout";

const row = "flex h-11 w-full cursor-pointer items-center gap-3 px-4 text-left text-sm text-ink hover:bg-hover";

export default function UserMenu() {
  const { user } = useAuth();
  const base = useBasePath();
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const isSeller = user.role === "SELLER";

  useEffect(() => {
    if (!open) return;
    const onPointer = (event) => !box.current?.contains(event.target) && setOpen(false);
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-label={`Your account, ${user.name}`} onClick={() => setOpen(!open)} className="flex cursor-pointer items-center gap-3 text-left text-ink">
        <Avatar src={isSeller ? user.brandLogoUrl : user.profilePhotoUrl} name={user.name} logo={isSeller} />
        <span className="hidden max-w-48 sm:block">
          <span className="block truncate text-sm font-semibold">{user.name}</span>
          <span className="block text-xs text-muted">{ROLE_LABELS[user.role] ?? user.role}</span>
        </span>
        <ChevronDown size={18} className={`shrink-0 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-3 w-60 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <Link to={`${base}/profile`} onClick={() => setOpen(false)} className={row}>
            <UserRound size={18} aria-hidden="true" /> Profile
          </Link>
          <Link to={`${base}/settings`} onClick={() => setOpen(false)} className={row}>
            <Settings size={18} aria-hidden="true" /> Settings
          </Link>
          <button type="button" onClick={logout} className={`${row} border-t border-line`}>
            <LogOut size={18} aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
