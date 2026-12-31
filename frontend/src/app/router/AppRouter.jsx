import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import PermissionGate from "./PermissionGate";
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
import { StatusLeadsPage } from "../../features/admin/pages/ManageLeadsPage";
import ImportLeadsPage from "../../features/admin/pages/ImportLeadsPage";
import AddLeadPage from "../../features/admin/leads/components/AddLeadPage";
import ManageSellersPage from "../../features/admin/pages/ManageSellersPage";
import AddSellerPage from "../../features/admin/pages/AddSellerPage";
import AcceptInvitationPage from "../../features/auth/pages/AcceptInvitationPage";
import ManageMasterData from "../../features/admin/pages/ManageMasterData";
import ManageServicesPage from "../../features/admin/master-data/services/pages/ManageServicesPage";
import ManageTaskTemplatesPage from "../../features/admin/master-data/task-templates/pages/ManageTaskTemplatesPage";
import PurchasedServicesPage from "../../features/admin/service-delivery/pages/PurchasedServicesPage";
import TasksPage from "../../features/tasks/pages/TasksPage";
import AddTaskPage from "../../features/tasks/pages/AddTaskPage";
import SellerProductsPage from "../../features/seller/products/pages/SellerProductsPage";
import SellerTasksPage from "../../features/seller/tasks/pages/SellerTasksPage";
import ManageStatesPage from "../../features/admin/master-data/states/pages/ManageStatesPage";
import ManageTeamsPage from "../../features/admin/pages/ManageTeamsPage";
import ManageDepartmentsPage from "../../features/admin/teams/departments/pages/ManageDepartmentsPage";
import ManageEmployeesPage from "../../features/admin/teams/employees/pages/ManageEmployeesPage";
import AddDepartmentPage from "../../features/admin/teams/departments/pages/AddDepartmentPage";
import AddEmployeePage from "../../features/admin/teams/employees/pages/AddEmployeePage";
import ManageCategoriesPage from "../../features/admin/master-data/categories/pages/ManageCategoriesPage";
import AddCategoryPage from "../../features/admin/master-data/categories/pages/AddCategoryPage";
import RolesPage from "../../features/admin/access-control/pages/RolesPage";
import PermissionsPage from "../../features/admin/access-control/pages/PermissionsPage";
import UserRolesPage from "../../features/admin/access-control/pages/UserRolesPage";
import DepartmentModulesPage from "../../features/admin/access-control/pages/DepartmentModulesPage";
import ManageMarketplacesPage from "../../features/admin/master-data/marketplaces/pages/ManageMarketplacesPage";
import ManageServiceGroupsPage from "../../features/admin/master-data/service-groups/pages/ManageServiceGroupsPage";
import ManageSegmentsPage from "../../features/admin/master-data/segments/pages/ManageSegmentsPage";
import OnboardingStartPage from "../../features/seller/onBoarding/pages/OnboardingStartPage";
import OnboardingGuard from "../../features/seller/onBoarding/components/OnboardingGuard";
import BusinessInfoPage from "../../features/seller/onBoarding/pages/BusinessInfoPage";
import SelectServicesPage from "../../features/seller/onBoarding/pages/SelectServicesPage";
import ContractPage from "../../features/seller/onBoarding/pages/ContractPage";
import PaymentPage from "../../features/seller/onBoarding/pages/PaymentPage";
import BillsPage from "../../features/seller/bills/pages/BillsPage";
import NotificationsPage from "../../features/notifications/pages/NotificationsPage";
import ProfilePage from "../../features/account/pages/ProfilePage";
import SettingsPage from "../../features/account/pages/SettingsPage";
import DocumentsPage from "../../features/seller/documents/pages/DocumentsPage";
import SetPasswordPage from "../../features/seller/onBoarding/pages/SetPasswordPage";
import Loading from "../../components/ui/Loading";
function HomeRedirect() {
  const { user, authLoading } = useAuth();

  if (authLoading) return <Loading fullScreen label="Checking your session..." />;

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
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route path="/onboarding/start" element={<OnboardingStartPage />} />
      <Route path="/onboarding" element={<OnboardingGuard />}>
        <Route path="business-info" element={<BusinessInfoPage />} />
        <Route path="services" element={<SelectServicesPage />} />
        <Route path="contract" element={<ContractPage />} />
        <Route path="payment" element={<PaymentPage />} />
        <Route path="password" element={<SetPasswordPage />} />
      </Route>

      {Object.keys(ROLE_ROUTES).map((role) => (
        <Route key={role} element={<ProtectedRoute allowedRole={role} />}>
          <Route path={role.toLowerCase()} element={<DashboardLayout />}>
            <Route element={<PermissionGate />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="change-password" element={<Navigate to={`/${role.toLowerCase()}/profile`} replace />} />
              {/* Staff pages exist for every staff role; PermissionGate blocks the ones the
                user's permissions don't allow, and the API checks again on every request. */}
              {role !== "SELLER" && (
                <>
                  <Route path="leads" element={<ManageLeadsPage />} />
                  <Route path="leads/:status" element={<StatusLeadsPage />} />
                  <Route
                    path="leads/all-leads"
                    element={
                      <Navigate to={`/${role.toLowerCase()}/leads`} replace />
                    }
                  />
                  <Route path="leads/add-lead" element={<AddLeadPage />} />
                  <Route path="leads/import" element={<ImportLeadsPage />} />
                  <Route path="sellers" element={<ManageSellersPage />} />
                  <Route
                    path="sellers/sellers"
                    element={
                      <Navigate to={`/${role.toLowerCase()}/sellers`} replace />
                    }
                  />
                  <Route
                    path="sellers/all-sellers"
                    element={
                      <Navigate to={`/${role.toLowerCase()}/sellers`} replace />
                    }
                  />
                  <Route
                    path="sellers/add-seller"
                    element={<AddSellerPage />}
                  />
                  <Route path="master-data" element={<ManageMasterData />}>
                    <Route index element={<Navigate to="services" replace />} />
                    <Route path="services" element={<ManageServicesPage />} />
                    <Route path="states" element={<ManageStatesPage />} />
                    <Route
                      path="categories"
                      element={<ManageCategoriesPage />}
                    />
                    <Route
                      path="categories/add"
                      element={<AddCategoryPage />}
                    />
                    <Route path="segments" element={<ManageSegmentsPage />} />
                    <Route path="task-templates" element={<ManageTaskTemplatesPage />} />
                    <Route
                      path="marketplaces"
                      element={<ManageMarketplacesPage />}
                    />
                    <Route
                      path="service-groups"
                      element={<ManageServiceGroupsPage />}
                    />
                  </Route>
                  <Route path="purchased-services" element={<PurchasedServicesPage />} />
                  <Route path="tasks">
                    <Route index element={<Navigate to="all-tasks" replace />} />
                    <Route path="all-tasks" element={<TasksPage />} />
                    <Route path="add-task" element={<AddTaskPage />} />
                  </Route>
                  <Route path="teams" element={<ManageTeamsPage />}>
                    <Route
                      index
                      element={<Navigate to="departments" replace />}
                    />
                    <Route
                      path="departments"
                      element={<ManageDepartmentsPage />}
                    />
                    <Route
                      path="department/add"
                      element={<AddDepartmentPage />}
                    />
                    <Route path="employees" element={<ManageEmployeesPage />} />
                    <Route path="employees/add" element={<AddEmployeePage />} />
                  </Route>
                </>
              )}
              {role === "SELLER" && <Route path="products" element={<SellerProductsPage />} />}
              {role === "SELLER" && <Route path="products/*" element={<Navigate to="/seller/products" replace />} />}
              {role === "SELLER" && <Route path="tasks" element={<SellerTasksPage />} />}
              {role === "SELLER" && <Route path="tasks/*" element={<Navigate to="/seller/tasks" replace />} />}
              {role === "SELLER" && <Route path="bills" element={<BillsPage />} />}
              {role === "SELLER" && <Route path="documents" element={<DocumentsPage />} />}
              {/* Access control manages access itself, so it stays Admin-only. */}
              {role === "ADMIN" && (
                <>
                  <Route path="access-control">
                    <Route index element={<Navigate to="roles" replace />} />
                    <Route path="roles" element={<RolesPage />} />
                    <Route path="permissions" element={<PermissionsPage />} />
                    <Route path="user-roles" element={<UserRolesPage />} />
                    <Route
                      path="department-modules"
                      element={<DepartmentModulesPage />}
                    />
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
        </Route>
      ))}

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
