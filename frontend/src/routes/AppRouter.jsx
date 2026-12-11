import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import { useAuth } from "../features/auth/context/AuthContext";
import LoginPage from "../features/auth/pages/LoginPage";
import { getDashboardRoute, ROLE_ROUTES } from "../features/auth/utils/roleRoutes";
import DashboardPage from "../features/dashboard/pages/DashboardPage";
import DashboardLayout from "../layouts/DashboardLayout";


function HomeRedirect() {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Checking your session...
      </div>
    );
  }

  return <Navigate to={user ? getDashboardRoute(user.role) : "/login"} replace />;
}

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      {Object.keys(ROLE_ROUTES).map((role) => (
        <Route key={role} element={<ProtectedRoute allowedRole={role} />}>
          <Route path={role.toLowerCase()} element={<DashboardLayout />}>
            <Route path="dashboard" element={<DashboardPage />} />
            {/* Sidebar pages you haven't built yet */}
            <Route path="*" element={<p className="p-4">Page coming soon.</p>} />
          </Route>
        </Route>
      ))}

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}