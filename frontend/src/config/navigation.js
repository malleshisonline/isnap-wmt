import { ClipboardList, FileText, LayoutGrid, Users, Bell, KeyRound } from "lucide-react";

const dashboard = { label: "Dashboard", icon: LayoutGrid, path: "dashboard" };
const master = { label: "Master Data", icon: Users, children: ["Departments", "Designations"] };
const leads = { label: "Leads", icon: FileText, children: ["All Leads", "Add Lead"] };
const sellers = { label: "Sellers", icon: Users, children: ["All Sellers", "Add Seller"] };
const teams = { label: "Teams", icon: FileText, children: ["All Teams", "Add Team"] };
const tasks = { label: "Tasks", icon: ClipboardList, children: ["All Tasks", "Add Task"] };
const invoices = { label: "Invoices", icon: FileText, children: ["All Invoices"] };
const reports = { label: "Reports", icon: LayoutGrid, children: ["Task Report", "Lead Report"] };
const products = { label: "Products", icon: FileText, children: ["All Products"] };
const notifications = { label: "Notifications", icon: Bell, path: "notifications" };
const password = { label: "Change Password", icon: KeyRound, path: "change-password" };

export const NAVIGATION = {
  ADMIN: [dashboard, master, leads, sellers, teams, tasks, invoices, reports, products, notifications, password],
  SELLER: [dashboard, products, tasks, password],
  EMPLOYEE: [dashboard, leads, tasks, notifications, password],
  MANAGER: [dashboard, tasks, invoices, products, notifications, password],
};

export const slug = (text) => text.toLowerCase().replaceAll(" ", "-");