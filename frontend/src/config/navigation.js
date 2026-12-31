import { ClipboardList, FolderOpen, FileText, LayoutGrid, Package, Users, Bell, KeyRound, PackageCheck, ReceiptIndianRupee, ShieldCheck } from "lucide-react";

// `permission`: the user needs it to see the item and open its pages.
// `adminOnly`: only Admin sees it (access control, and reports until they get a permission).
// Items with neither (dashboard, notifications, password) are always available.
const dashboard = { label: "Dashboard", icon: LayoutGrid, path: "dashboard" };
const master = { label: "Master Data", icon: Users, children: ["Services", "Service Groups", "Segments", "Marketplaces", "States", "Categories", { label: "Task Templates", path: "task-templates", permission: "task-templates.view" }], permission: "master-data.view" };
// Sub-menu by status (from #31); each opens /<role>/leads/<status>, and "All Leads" redirects to /leads.
const leads = {
  label: "Leads",
  icon: FileText,
  // "All Leads" is the section page itself (/leads), so its link can be highlighted.
  children: [{ label: "All Leads", path: "" }, "New", "Contacted", "Lost", "Won"],
  permission: "leads.view",
};
const sellers = { label: "Sellers", icon: Users, path: "sellers", permission: "sellers.view" };
const teams = { label: "Teams", icon: FileText, children: ["Departments", "Employees"], permission: "teams.view" };
// What sellers bought, for the people who create the tasks to deliver it
const purchased = { label: "Purchased Services", icon: PackageCheck, path: "purchased-services", permission: "tasks.create" };
const tasks = { label: "Tasks", icon: ClipboardList, children: ["All Tasks", { label: "Add Task", path: "add-task", permission: "tasks.create" }], permission: "tasks.view" };
// Sellers have one page with the progress of their services, so no sub-menu
const sellerTasks = { label: "Tasks", icon: ClipboardList, path: "tasks", permission: "tasks.view" };
const invoices = { label: "Invoices", icon: FileText, children: ["All Invoices"], permission: "billing.view" };
// A seller's own monthly subscription bills. Not GST invoices, so not under "Invoices".
const bills = { label: "Monthly Bills", icon: ReceiptIndianRupee, path: "bills", permission: "billing.view" };
// Business documents the seller uploads for the brand launch.
const documents = { label: "Documents", icon: FolderOpen, path: "documents" };
const reports = { label: "Reports", icon: LayoutGrid, children: ["Task Report", "Lead Report"], adminOnly: true };
const products = { label: "Products", icon: Package, children: ["All Products"], permission: "catalog.view" };
// Sellers send their product files and image links on one page, so no sub-menu
const sellerProducts = { label: "Products", icon: Package, path: "products", permission: "catalog.view" };
const notifications = { label: "Notifications", icon: Bell, path: "notifications" };
const password = { label: "Change Password", icon: KeyRound, path: "change-password" };
// Short labels so they fit the sidebar on one line; `path` keeps the URLs as /access-control/...
const accessControl = {
  label: "Access",
  path: "access-control",
  icon: ShieldCheck,
  children: ["Roles", "Permissions", "User Roles", { label: "Dept Modules", path: "department-modules" }],
  adminOnly: true,
};

// One menu for all staff (Admin, Manager, Employee, custom roles): what each person sees is
// decided by their permissions, never by their role name (CLAUDE.md §11).
const STAFF = [dashboard, master, leads, sellers, teams, purchased, tasks, invoices, reports, products, accessControl, notifications, password];
const SELLER = [dashboard, documents, sellerProducts, sellerTasks, bills, notifications, password];

export const navigationFor = (accountType) => (accountType === "SELLER" ? SELLER : STAFF);

// Keeps an item when the user may see it; `can` and `isAdmin` come from usePermissions().
// A section is also shown when only one of its pages is allowed, e.g. Task Templates in Master Data.
export const isVisible = (item, { can, isAdmin }) =>
  item.adminOnly
    ? isAdmin
    : !item.permission || can(item.permission) || Boolean(item.children?.some((child) => child.permission && can(child.permission)));

export const slug = (text) => text.toLowerCase().replaceAll(" ", "-");

export const sectionOf = (item) => item.path ?? slug(item.label);

// A child is a label ("All Tasks") or { label, path }. It needs its section's permission, unless it has its own.
export const childLink = (child, { permission }) => ({
  permission,
  ...(typeof child === "string" ? { label: child, path: slug(child) } : child),
});

const SECTION_PERMISSIONS = Object.fromEntries(
  [master, leads, sellers, teams, purchased, tasks, invoices, bills, products].map((item) => [sectionOf(item), item.permission]),
);

// Pages that need a different permission than their section, for example to create something.
const PAGE_PERMISSIONS = {
  "leads/add-lead": "leads.create",
  "leads/import": "leads.create",
  "sellers/add-seller": "sellers.create",
  "teams/department/add": "teams.create",
  "teams/employees/add": "teams.create",
  "master-data/categories/add": "master-data.create",
  "master-data/task-templates": "task-templates.view",
  "tasks/add-task": "tasks.create",
};

// Permission needed for a path after the role, e.g. "leads/add-lead" in /employee/leads/add-lead.
export const permissionForPath = (path) =>
  PAGE_PERMISSIONS[path.replace(/\/+$/, "")] ?? SECTION_PERMISSIONS[path.split("/")[0]];

const inSales = (user) => !!user?.department?.name?.trim().toUpperCase().startsWith("SALES");

export const isSalesManager = (user) => user?.role === "MANAGER" && inSales(user);

export const isSalesEmployee = (user) => user?.role === "EMPLOYEE" && inSales(user);

export const canCreateSeller = (user, { can, isAdmin }) =>
  isAdmin || (isSalesManager(user) && can("sellers.create"));
