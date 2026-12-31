import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import useIdleLogout from "../features/auth/hooks/useIdleLogout.js";
import PageLoader from "../components/ui/PageLoader";

export default function DashboardLayout() {
  const [open, setOpen] = useState(() => window.innerWidth >= 1024);
  const closeOnMobile = () => window.innerWidth < 1024 && setOpen(false);
  useIdleLogout();

  return (
    <div className="flex h-dvh bg-page">
      {open && (
        <>
          <div className="fixed inset-0 z-10 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />
          <aside className="fixed inset-y-0 left-0 z-20 w-58 shrink-0 lg:static">
            <Sidebar onNavigate={closeOnMobile} />
          </aside>
        </>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setOpen((v) => !v)} />
        <PageLoader className="h-full overflow-y-auto p-3">
          <Outlet />
        </PageLoader>
      </div>
    </div>
  );
}