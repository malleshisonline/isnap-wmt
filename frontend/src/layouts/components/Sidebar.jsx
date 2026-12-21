import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut } from "lucide-react";
import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { NAVIGATION, slug } from "../../config/navigation";
import { useAuth } from "../../features/auth/context/AuthContext";
import { usePermissions } from "../../features/auth/hooks/usePermissions";

const row = "flex w-full cursor-pointer items-center gap-4 rounded-md px-4 py-3 text-sm";
const linkClass = ({ isActive }) =>
  `${row} ${isActive ? "bg-[#3fa535] text-white" : "text-gray-700 hover:bg-green-50"}`;

export default function Sidebar({ onNavigate }) {
  const { user, logout } = useAuth();
  const { can, loading } = usePermissions();
  const items = (NAVIGATION[user.role] ?? []).filter(
    (item) => !item.permission || (!loading && can(item.permission)),
  );
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const base = `/${user.role.toLowerCase()}`;
  const [open, setOpen] = useState(pathname.split("/")[2]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      queryClient.clear(); // don't leave data for the next user
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="flex h-full flex-col bg-white shadow-sm">
      <div className="flex h-20 shrink-0 items-center justify-center border-b border-gray-200">
        <img src="/images/isnap logo.png" alt="isnap" className="h-12" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {items.map(({ label, icon: Icon, path, children }) => {
          const key = slug(label);
          if (!children) {
            return (
              <NavLink key={key} to={`${base}/${path}`} className={linkClass} onClick={onNavigate}>
                <Icon size={18} /> {label}
              </NavLink>
            );
          }
          const expanded = open === key;
          return (
            <div key={key}>
              <button
                className={`${row} text-gray-700 hover:bg-green-50`}
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : key)}
              >
                <Icon size={18} className="text-[#3fa535]" /> {label}
                <ChevronDown size={16} className={`ml-auto ${expanded ? "rotate-180" : ""}`} />
              </button>
              {expanded && (
                <div className="ml-8">
                  {children.map((child) => (
                    <NavLink key={child} to={`${base}/${key}/${slug(child)}`} className={linkClass} onClick={onNavigate}>
                      {child}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <button className={`${row} text-gray-700 hover:bg-green-50`} onClick={handleLogout}>
          <LogOut size={18} className="text-[#3fa535]" /> Logout
        </button>
      </nav>
    </div>
  );
}