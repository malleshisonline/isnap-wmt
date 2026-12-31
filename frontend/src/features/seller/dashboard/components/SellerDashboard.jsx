import { Bell, CalendarDays, CircleCheck, Package } from "lucide-react";
import { useAuth } from "../../../auth/context/AuthContext";
import { usePermissions } from "../../../auth/hooks/usePermissions";
import { useLatestNotifications } from "../../../notifications/hooks/useNotifications";
import { useBills } from "../../bills/hooks/useBills";
import { billDay } from "../../bills/schemas/billSchema";
import { formatPaise } from "../../onBoarding/schemas/serviceSelectionSchema";
import { useServices } from "../../tasks/hooks/useSellerTasks";
import { SELLER_TASK_STATUSES } from "../../tasks/schemas/sellerTaskStatus";
import QuickActions from "./QuickActions";
import SellerBanner from "./SellerBanner";
import SummaryTile from "./SummaryTile";
import TasksOverview from "./TasksOverview";
import UpcomingPayments from "./UpcomingPayments";

// `counts` is null for a service whose tasks are not planned yet
const countTasks = (services = []) =>
  Object.fromEntries(Object.keys(SELLER_TASK_STATUSES).map((status) => [
    status,
    services.reduce((sum, service) => sum + (service.counts?.[status] ?? 0), 0),
  ]));

export default function SellerDashboard() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const canViewTasks = can("tasks.view");
  const canViewBills = can("billing.view");
  const services = useServices({ enabled: canViewTasks });
  const bills = useBills({ enabled: canViewBills });
  const notifications = useLatestNotifications();

  const counts = countTasks(services.data?.services);
  const open = counts.NEW + counts.IN_PROGRESS + counts.DELAYED;
  // The API sends the newest bill first; the oldest unpaid one has to be paid first
  const due = (bills.data ?? []).filter((bill) => bill.status === "DUE").reverse();
  const next = due[0];

  return (
    // @container: the cards follow the width of this page, which changes with the sidebar
    <div className="@container space-y-3">
      <SellerBanner name={user.name} />

      <div className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
        {canViewTasks && (
          <SummaryTile query={services} icon={CircleCheck} tone="green" label="Pending Tasks" value={open} to="/seller/tasks" />
        )}
        {canViewBills && (
          <SummaryTile
            query={bills}
            icon={CalendarDays}
            tone="violet"
            label="Next Payment Due"
            value={formatPaise(next?.totalAmount ?? 0)}
            note={next ? `${next.isOverdue ? "Overdue:" : "on"} ${billDay(next.dueDate)}` : "Nothing to pay"}
            alert={next?.isOverdue}
            to="/seller/bills"
          />
        )}
        {canViewTasks && (
          <SummaryTile query={services} icon={Package} tone="blue" label="Active Services" value={services.data?.services.length} to="/seller/tasks" />
        )}
        <SummaryTile query={notifications} icon={Bell} tone="orange" label="New Notifications" value={notifications.data?.unreadCount} to="/seller/notifications" />
      </div>

      <div className="grid gap-3 @5xl:grid-cols-2">
        {canViewBills && <UpcomingPayments query={bills} due={due} />}
        {canViewTasks && <TasksOverview query={services} counts={counts} open={open} />}
      </div>

      <QuickActions canViewTasks={canViewTasks} />
    </div>
  );
}
