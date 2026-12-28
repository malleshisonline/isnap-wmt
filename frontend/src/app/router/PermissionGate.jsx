import { ShieldAlert } from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { isSalesManager, permissionForPath } from "../../config/navigation";
import { useAuth } from "../../features/auth/context/AuthContext";
import { usePermissions } from "../../features/auth/hooks/usePermissions";
import { getDashboardRoute } from "../../features/auth/utils/roleRoutes";

// Blocks pages the user's role doesn't allow, even when the URL is typed directly.
export default function PermissionGate() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { can, isAdmin, loading } = usePermissions();

  // pathname is /<role>/<path>; check the part after the role.
  const pagePath = pathname.split("/").slice(2).join("/");
  const permission = permissionForPath(pagePath);
  if (!permission) return <Outlet />;

  if (loading) {
    return <div className="h-40 animate-pulse rounded-xl bg-surface" aria-label="Checking access" />;
  }

  const isSellerCreationPage = pagePath.replace(/\/+$/, "") === "sellers/add-seller";
  if (
    can(permission) &&
    (!isSellerCreationPage || isAdmin || isSalesManager(user))
  ) {
    return <Outlet />;
  }

  return (
    <div className="grid place-items-center rounded-xl border border-line bg-surface px-6 py-20 text-center shadow-sm">
      <ShieldAlert size={40} className="text-red-500" />
      <h1 className="mt-4 text-lg font-semibold text-ink">You don't have access to this page</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Your role doesn't include this section. If you need it, ask your admin to update your role.
      </p>
      <Link
        to={getDashboardRoute(user.role)}
        className="mt-6 inline-flex h-11 items-center rounded-md bg-[#3fa535] px-5 text-sm text-white hover:bg-[#368f2d]"
      >
        Go to dashboard
      </Link>
    </div>
  );
}
