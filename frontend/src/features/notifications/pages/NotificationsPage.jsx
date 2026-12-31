import { useState } from "react";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import { errorMessage } from "../../../lib/errorMessage";
import NotificationItem from "../components/NotificationItem";
import SoundToggle from "../components/SoundToggle";
import { useMarkAllRead, useNotificationsPage, useOpenNotification } from "../hooks/useNotifications";
import Loading from "../../../components/ui/Loading";

const PAGE_SIZE = 20;
const FILTERS = [["All", false], ["Unread", true]];

export default function NotificationsPage() {
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useNotificationsPage({ page, pageSize: PAGE_SIZE, unread });
  const open = useOpenNotification();
  const readAll = useMarkAllRead();

  return (
    <div className="space-y-4">
      <PageHeader title="Notifications" />
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <div role="group" aria-label="Show" className="flex gap-2">
            {FILTERS.map(([label, value]) => (
              <button key={label} type="button" aria-pressed={unread === value} onClick={() => { setUnread(value); setPage(1); }} className={`h-10 cursor-pointer rounded-md border px-4 text-sm ${unread === value ? "border-[#3fa535] bg-[#3fa535] text-white" : "border-line text-ink"}`}>
                {label}{value && data ? ` (${data.unreadCount})` : ""}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <SoundToggle />
            <button type="button" disabled={!data?.unreadCount || readAll.isPending} onClick={() => readAll.mutate(undefined, { onSuccess: () => setPage(1) })} className="h-10 cursor-pointer rounded-md border border-line px-4 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-50">
              Mark all as read
            </button>
          </div>
        </div>

        {isPending && <Loading label="Loading your notifications..." />}
        {!data && error && (
          <div role="alert" className="p-6">
            <p className="text-sm text-red-600">{errorMessage(error, "Couldn't load your notifications.")}</p>
            <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
          </div>
        )}
        {data?.data.length === 0 && (
          <p className="p-8 text-center text-sm text-muted">{unread ? "You have read everything." : "You have no notifications."}</p>
        )}
        <div className="divide-y divide-line">
          {data?.data.map((item) => <NotificationItem key={item.id} item={item} onOpen={open} />)}
        </div>
        {data && <Pagination page={page} totalPages={Math.ceil(data.total / PAGE_SIZE)} onChange={setPage} />}
      </section>
    </div>
  );
}
