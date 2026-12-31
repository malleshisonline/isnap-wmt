
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/context/AuthContext";
import { getDashboardRoute } from "../../features/auth/utils/roleRoutes";
import Loading from "../../components/ui/Loading";

export default function ProtectedRoute({ allowedRole }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) return <Loading fullScreen label="Checking your session..." />;

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  if (user.accountStatus !== "ACTIVE") {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return (
      <Navigate
        to={getDashboardRoute(user.role)}
        replace
      />
    );
  }

  return <Outlet />;
}
