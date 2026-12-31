import { Bell, CalendarClock, CircleCheckBig, ClipboardList, FileText, ReceiptIndianRupee, Trophy, UserPlus } from "lucide-react";
import { timeAgo } from "../../dashboard/utils/formatTime";

// A type that is not listed here gets the bell, so new modules work without changes.
const ICONS = {
  LEAD_ASSIGNED: UserPlus,
  LEAD_WON: Trophy,
  FOLLOW_UP_SOON: CalendarClock,
  FOLLOW_UP_MISSED: CalendarClock,
  FOLLOW_UP_TODAY: CalendarClock,
  BILL_REMINDER: ReceiptIndianRupee,
  DOCUMENTS_PENDING: FileText,
  TASK_ASSIGNED: ClipboardList,
  TASK_COMPLETED: CircleCheckBig,
};

export default function NotificationItem({ item, onOpen }) {
  const Icon = ICONS[item.type] ?? Bell;
  return (
    <button type="button" onClick={() => onOpen(item)} className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-hover ${item.readAt ? "" : "bg-green-50 dark:bg-green-950/40"}`}>
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-green-100 text-[#14461a] dark:bg-green-950 dark:text-green-300">
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
        <span className={`block text-ink ${item.readAt ? "" : "font-semibold"}`}>{item.title}</span>
        {item.body && <span className="mt-0.5 block text-muted">{item.body}</span>}
        <span className="mt-1 block text-xs text-muted">{timeAgo(item.createdAt)}</span>
      </span>
      {!item.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-[#3fa535]"><span className="sr-only">Unread</span></span>}
    </button>
  );
}
