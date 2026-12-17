
export const ROLE_ROUTES = {
  ADMIN: "/admin/dashboard",
  MANAGER: "/manager/dashboard",
  EMPLOYEE: "/employee/dashboard",
  SELLER: "/seller/dashboard",
};

export function getDashboardRoute(role) {
  return ROLE_ROUTES[role] ?? "/login";
}
