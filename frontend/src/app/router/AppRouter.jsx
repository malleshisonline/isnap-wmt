import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import { useAuth } from "../../features/auth/context/AuthContext";
import LoginPage from "../../features/auth/pages/LoginPage";
import {
  getDashboardRoute,
  ROLE_ROUTES,
} from "../../features/auth/utils/roleRoutes";
import DashboardPage from "../../features/dashboard/pages/DashboardPage";
import DashboardLayout from "../../layouts/DashboardLayout";
import ForgotPasswordPage from "../../features/auth/pages/ForgotPasswordPage";
import ResetPasswordPage from "../../features/auth/pages/ResetPasswordPage";
import ManageLeadsPage from "../../features/admin/pages/ManageLeadsPage";
import ManageMasterData from "../../features/admin/pages/ManageMasterData";
import ManageServicesPage from "../../features/admin/master-data/services/pages/ManageServicesPage";
import ManageStatesPage from "../../features/admin/master-data/states/pages/ManageStatesPage";

function HomeRedirect() {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Checking your session...
      </div>
    );
  }

  return (
    <Navigate to={user ? getDashboardRoute(user.role) : "/login"} replace />
  );
}

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {Object.keys(ROLE_ROUTES).map((role) => (
        <Route key={role} element={<ProtectedRoute allowedRole={role} />}>
          <Route path={role.toLowerCase()} element={<DashboardLayout />}>
            <Route path="dashboard" element={<DashboardPage />} />
            {role === "ADMIN" && (
              <>
                <Route path="leads" element={<ManageLeadsPage />} />
                <Route path="master-data" element={<ManageMasterData />}>
                  <Route index element={<Navigate to="services" replace />} />
                  <Route path="services" element={<ManageServicesPage />} />
                  <Route path="states" element={<ManageStatesPage />} />
                </Route>
              </>
            )}
            {/* Sidebar pages you haven't built yet */}
            <Route
              path="*"
              element={<p className="p-4">Page coming soon.</p>}
            />
          </Route>
        </Route>
      ))}

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
