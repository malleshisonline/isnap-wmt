import { ClipboardList, FileText, LayoutGrid, Users, Bell, KeyRound } from "lucide-react";

const dashboard = { label: "Dashboard", icon: LayoutGrid, path: "dashboard" };
const master = { label: "Master Data", icon: Users, children: ["Services", "States", "Categories"] };
const leads = { label: "Leads", icon: FileText, path: "leads" };
const adminLeads = {
  label: "Leads",
  icon: FileText,
  children: ["All Leads", "New", "Contacted", "Lost", "Won"],
};
const sellers = { label: "Sellers", icon: Users, path: "sellers" };
const teams = { label: "Teams", icon: FileText, children: ["Departments", "Employees"] };
const tasks = { label: "Tasks", icon: ClipboardList, children: ["All Tasks", "Add Task"] };
const invoices = { label: "Invoices", icon: FileText, children: ["All Invoices"] };
const reports = { label: "Reports", icon: LayoutGrid, children: ["Task Report", "Lead Report"] };
const products = { label: "Products", icon: FileText, children: ["All Products"] };
const notifications = { label: "Notifications", icon: Bell, path: "notifications" };
const password = { label: "Change Password", icon: KeyRound, path: "change-password" };

export const NAVIGATION = {
  ADMIN: [dashboard, master, adminLeads, sellers, teams, tasks, invoices, reports, products, notifications, password],
  SELLER: [dashboard, products, tasks, password],
  EMPLOYEE: [dashboard, leads, tasks, notifications, password],
  MANAGER: [dashboard, tasks, invoices, products, notifications, password],
};

export const slug = (text) => text.toLowerCase().replaceAll(" ", "-");