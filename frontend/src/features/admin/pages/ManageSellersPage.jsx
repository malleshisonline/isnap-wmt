import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import { errorMessage } from "../../../lib/errorMessage";
import SellerDrawer from "../sellers/components/SellerDrawer";
import SellersTable from "../sellers/components/SellersTable";
import { useDeleteSeller, useResendInvitation, useSellersQuery, useSellerStatus } from "../sellers/hooks/useSellers";
import { SELLER_STATUSES } from "../sellers/schemas/sellerSchema";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { useBasePath } from "../../auth/hooks/useBasePath";
import { useAuth } from "../../auth/context/AuthContext";
import { canCreateSeller } from "../../../config/navigation";


const LIMIT = 10;
const EMPTY = { search: "", status: "" };

export default function ManageSellersPage() {
  const { can, isAdmin } = usePermissions();
  const { user } = useAuth();
  const base = useBasePath();
  const location = useLocation();
  const [filters, setFilters] = useState({ ...EMPTY, page: 1 });
  const [draft, setDraft] = useState(EMPTY);
  const [drawer, setDrawer] = useState(null); // { sellerId, readOnly }
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const { data, isPending, isError, error } = useSellersQuery({ ...filters, limit: LIMIT });
  const remove = useDeleteSeller();
  const setStatus = useSellerStatus();
  const resend = useResendInvitation();
  const actionError = remove.error ?? setStatus.error ?? resend.error;
  const canResendInvitation = canCreateSeller(user, { can, isAdmin });
  const canEditSellers = can("sellers.edit");

  const handleDelete = (seller) => {
    if (!window.confirm(`Delete ${seller.sellerProfile?.businessName ?? seller.name}? The linked lead returns to Follow Up.`)) return;
    remove.mutate(seller.id, { onSuccess: () => setNotice("Seller deleted.") });
  };

  const menuItems = (seller) => {
    const { id, accountStatus } = seller;
    const items = [];
    if (accountStatus === "INVITED" && canResendInvitation) {
      items.push({
        label: "Resend onboarding link",
        onClick: () =>
          resend.mutate(seller.email, {
            onSuccess: (d) => setNotice(d?.message ?? "If onboarding is pending, a new link was queued."),
          }),
      });
    }
    if (canEditSellers && accountStatus === "ACTIVE") {
      items.push({
        label: "Suspend",
        onClick: () =>
          window.confirm("Suspend this seller? They won't be able to log in.") &&
          setStatus.mutate(
            { id, accountStatus: "SUSPENDED" },
            { onSuccess: () => setNotice("Seller suspended.") },
          ),
      });
    }
    if (canEditSellers && accountStatus === "SUSPENDED") {
      items.push({
        label: "Activate",
        onClick: () =>
          setStatus.mutate(
            { id, accountStatus: "ACTIVE" },
            { onSuccess: () => setNotice("Seller activated.") },
          ),
      });
    }
    return items;
  };

  const control = "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";
  const banner = "rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/40";

  return (
    <div className="space-y-5">
      <PageHeader title="Manage Sellers" actionLabel="Add Seller" actionTo={canCreateSeller(user, { can, isAdmin }) ? `${base}/sellers/add-seller` : undefined} actionIcon={CirclePlus} />

      <form onSubmit={(e) => { e.preventDefault(); setFilters({ ...draft, page: 1 }); }} className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm">
        <input type="search" aria-label="Search sellers" placeholder="Search by business, contact or email" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} className={`${control} w-full max-w-lg flex-1`} />
        <select aria-label="Filter by status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className={`${control} w-full sm:w-48`}>
          <option value="">Select Status</option>
          {SELLER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]"><Search size={20} /></button>
        <button type="button" aria-label="Reset filters" onClick={() => { setDraft(EMPTY); setFilters({ ...EMPTY, page: 1 }); }} className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted transition hover:bg-gray-100"><RefreshCw size={18} /></button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-900/30 dark:text-green-300">
          {notice}<button onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {actionError && <p role="alert" className={banner}>{errorMessage(actionError)}</p>}
      {isError && <p role="alert" className={banner}>{errorMessage(error, "Couldn't load sellers.")}</p>}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Seller directory</h2>
            <p className="mt-1 text-xs text-muted">Manage seller accounts, invitations and status.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.pagination?.total ?? data?.sellers?.length ?? 0} sellers
          </span>
        </div>
        <SellersTable
          sellers={data?.sellers ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          menuItems={canEditSellers || canResendInvitation ? menuItems : undefined}
          onView={(s) => setDrawer({ sellerId: s.id, readOnly: true })}
          onEdit={can("sellers.edit") ? (s) => setDrawer({ sellerId: s.id, readOnly: false }) : undefined}
          onDelete={can("sellers.delete") ? handleDelete : undefined}
        />
        <Pagination page={filters.page} totalPages={data?.pagination?.totalPages ?? 1} onChange={(page) => setFilters({ ...filters, page })} />
      </section>

      {drawer && (
        <SellerDrawer key={drawer.sellerId} sellerId={drawer.sellerId} readOnly={drawer.readOnly} isAdmin={isAdmin} onClose={() => setDrawer(null)} onSaved={(m) => { setDrawer(null); setNotice(m); }} />
      )}
    </div>
  );
}