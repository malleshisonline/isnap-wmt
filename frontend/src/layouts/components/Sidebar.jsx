import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { childLink, isVisible, navigationFor, sectionOf } from "../../config/navigation";
import { useAuth } from "../../features/auth/context/AuthContext";
import { usePermissions } from "../../features/auth/hooks/usePermissions";
import { useUnreadCount } from "../../features/notifications/hooks/useNotifications";

const row = "flex w-full cursor-pointer items-center gap-4 rounded-md px-4 py-3 text-sm";

const idle = "text-gray-700 hover:bg-green-50 dark:hover:bg-hover";
const linkClass = ({ isActive }) => `${row} ${isActive ? "bg-[#3fa535] text-white" : idle}`;

const childLinkClass = ({ isActive }) =>
  `${row} ${isActive ? "bg-green-50 font-semibold text-[#268b1a] dark:bg-hover dark:text-green-300" : "text-gray-700 hover:bg-green-50 dark:hover:bg-hover"}`;

export default function Sidebar({ onNavigate }) {
  const { user } = useAuth();
  const { can, isAdmin, loading } = usePermissions();
  // While permissions load, show only the items everyone has (dashboard, password…).
  const items = navigationFor(user.role).filter((item) =>
    loading ? !item.permission && !item.adminOnly : isVisible(item, { can, isAdmin }),
  );
  const { pathname } = useLocation();
  const isSeller = user.role === "SELLER";
  // The same request as the bell, so this asks the server nothing extra
  const unread = useUnreadCount();
  const base = `/${user.role.toLowerCase()}`;
  const [open, setOpen] = useState(pathname.split("/")[2]);

  return (
    <div className="flex h-full flex-col bg-white shadow-sm">
      <div className="flex h-17 shrink-0 items-center justify-center border-b border-gray-200">
        <img src="/images/isnap logo.png" alt="isnap" className="h-12" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {items.map((item) => {
          const { label, icon: Icon, path, children } = item;
          const key = sectionOf(item);
          if (!children) {
            return (
              <NavLink key={key} to={`${base}/${path}`} className={linkClass} onClick={onNavigate}>
                <Icon size={18} /> {label}
                {isSeller && path === "notifications" && unread > 0 && (
                  <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-[#fff]">
                    {unread > 99 ? "99+" : unread}<span className="sr-only"> unread</span>
                  </span>
                )}
              </NavLink>
            );
          }
          const expanded = open === key;
          return (
            <div key={key}>
              <button
                className={`${row} ${idle}`}
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : key)}
              >
                <Icon size={18} className="text-[#3fa535]" /> {label}
                <ChevronDown size={16} className={`ml-auto ${expanded ? "rotate-180" : ""}`} />
              </button>
              {expanded && (
                <div className="ml-8">
                  {children.map((child) => childLink(child, item)).filter((child) => isVisible(child, { can, isAdmin })).map((child) => (
                    <NavLink key={child.path} to={`${base}/${key}/${child.path}`} className={linkClass} onClick={onNavigate}>
                      {child.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}