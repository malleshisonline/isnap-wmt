import { CirclePlus, Download, RefreshCw, Search, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import EditLeadDrawer from "../leads/components/EditLeadDrawer";
import LeadsTable from "../leads/components/LeadsTable";
import {
  errorMessage,
  useDeleteLead,
  useFetchWebsiteLeads,
  useLeadsQuery,
} from "../leads/hooks/useLeads";
import { LEAD_STATUSES } from "../leads/schemas/leadSchema";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { useBasePath } from "../../auth/hooks/useBasePath";

const LIMIT = 10;
const EMPTY = { search: "", status: "" };
const STATUS_BY_SLUG = {
  new: "NEW",
  contacted: "CONTACTED",
  lost: "LOST",
  won: "WON",
};

export default function ManageLeadsPage({ statusSlug }) {
  const { can, scopeOf } = usePermissions();
  const base = useBasePath();

  const location = useLocation();
  const routeStatus = STATUS_BY_SLUG[statusSlug];
  const statusLabel = LEAD_STATUSES.find((status) => status.value === routeStatus)?.label;
  const [filters, setFilters] = useState(() => ({
    ...EMPTY,
    status: routeStatus ?? "",
    page: 1,
  }));
  const [draft, setDraft] = useState(() => ({
    ...EMPTY,
    status: routeStatus ?? "",
  }));
  const [drawer, setDrawer] = useState(null); // { lead, readOnly }
  const [notice, setNotice] = useState(location.state?.notice ?? "");
  // Kept apart from `notice`, which hides itself: this stays until the waiting leads are fetched.
  const [moreWebsiteLeads, setMoreWebsiteLeads] = useState(false);

  useEffect(() => {
    if (!notice) return undefined;

    const timeoutId = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  const { data, isPending, isError, error } = useLeadsQuery({
    ...filters,
    status: routeStatus ?? filters.status,
    limit: LIMIT,
  });
  const remove = useDeleteLead();
  const websiteLeads = useFetchWebsiteLeads();

  const applyFilters = (e) => {
    e.preventDefault();
    setFilters({ ...draft, page: 1 });
  };
  const reset = () => {
    const resetFilters = { ...EMPTY, status: routeStatus ?? "" };
    setDraft(resetFilters);
    setFilters({ ...resetFilters, page: 1 });
  };
  const handleDelete = (lead) => {
    if (!window.confirm(`Delete the lead for ${lead.customerName}?`)) return;
    remove.mutate(lead.id, { onSuccess: () => setNotice("Lead deleted.") });
  };
  const handleFetchWebsiteLeads = () =>
    websiteLeads.mutate(undefined, {
      onSuccess: ({ data: result }) => {
        const { receivedCount, savedCount, skipped, hasMore } = result;
        // Skipped leads are not sent again, so keep their full details within reach.
        if (skipped.length) console.warn("Website leads not saved:", skipped);
        setMoreWebsiteLeads(hasMore);
        setFilters((current) => ({ ...current, page: 1 })); // newest leads are on page 1
        if (receivedCount === 0) {
          setNotice("No new leads from iSnap website.");
        } else if (savedCount > 0) {
          setNotice(`${savedCount} ${savedCount === 1 ? "lead" : "leads"} synced from iSnap website.`);
        }
      },
      onError: (err) => {
        const unsaved = err.response?.data?.details?.leads;
        if (unsaved) console.error("Website leads received but not saved:", unsaved);
      },
    });
  const skippedLeads = websiteLeads.data?.data?.skipped ?? [];

  const control =
    "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-5">
      <PageHeader
        title={statusLabel ? `${statusLabel} Leads` : "Manage Leads"}
        actionLabel="Add Lead"
        actionTo={can("leads.create") ? `${base}/leads/add-lead` : undefined}
        actionIcon={CirclePlus}
        secondaryActionLabel="Bulk Import"
        secondaryActionTo={can("leads.create") ? `${base}/leads/import` : undefined}
                secondaryActionIcon={Upload}
        tertiaryActionLabel={websiteLeads.isPending ? "Fetching..." : "Fetch Website Leads"}
        tertiaryActionOnClick={scopeOf("leads.create") === "ALL" ? handleFetchWebsiteLeads : undefined}
        tertiaryActionIcon={Download}
        tertiaryActionDisabled={websiteLeads.isPending}
      />

      <form
        onSubmit={applyFilters}
        className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <input
          type="search"
          aria-label="Search leads"
          placeholder="Search by customer, mobile or business"
          value={draft.search}
          onChange={(e) => setDraft({ ...draft, search: e.target.value })}
          className={`${control} w-full max-w-lg flex-1`}
        />
        {!routeStatus && (
          <select
            aria-label="Filter by status"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value })}
            className={`${control} w-full sm:w-48`}
          >
            <option value="">Select Status</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        <button
          type="submit"
          aria-label="Search"
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]"
        >
          <Search size={20} />
        </button>
        <button
          type="button"
          onClick={reset}
          aria-label="Reset filters"
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted transition hover:bg-gray-100"
        >
          <RefreshCw size={18} />
        </button>
      </form>

      {notice && (
        <p
          role="status"
          className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {notice}
          <button
            onClick={() => setNotice("")}
            className="cursor-pointer"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </p>
      )}
      {moreWebsiteLeads && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted shadow-sm"
        >
          <p>More leads are available on iSnap website. You can fetch them anytime.</p>
          <button
            type="button"
            onClick={handleFetchWebsiteLeads}
            disabled={websiteLeads.isPending}
            className="cursor-pointer rounded-md border border-[#3fa535] px-3 py-1.5 text-[#268b1a] hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {websiteLeads.isPending ? "Fetching..." : "Fetch more"}
          </button>
        </div>
      )}
      {remove.isError && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {errorMessage(remove.error)}
        </p>
      )}
      {websiteLeads.isError && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {errorMessage(websiteLeads.error, "Couldn't fetch website leads.")}
          {websiteLeads.error.response?.data?.details?.leads &&
            " The received leads are printed in the browser console. Copy them before leaving this page."}
        </p>
      )}
      {skippedLeads.length > 0 && (
        <div
          role="alert"
          className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          <div className="flex justify-between">
            <p className="font-semibold">
              {skippedLeads.length} website {skippedLeads.length === 1 ? "lead was" : "leads were"} not saved
            </p>
            <button
              type="button"
              onClick={() => websiteLeads.reset()}
              className="cursor-pointer"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
          <ul className="mt-1 list-inside list-disc">
            {skippedLeads.map(({ lead, reasons }) => (
              <li key={lead.id}>
                {lead.customerName} ({lead.phone}, {lead.email}): {reasons.join("; ")}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isError && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {errorMessage(error, "Couldn't load leads.")}
        </p>
      )}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              {statusLabel ? `${statusLabel} leads` : "Lead directory"}
            </h2>
            <p className="mt-1 text-xs text-muted">Track prospects and follow-up status.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.total ?? data?.items?.length ?? 0} leads
          </span>
        </div>
        <LeadsTable
          leads={data?.items ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(lead) => setDrawer({ lead, readOnly: true })}
          onEdit={can("leads.edit") ? (lead) => setDrawer({ lead, readOnly: false }) : undefined}
          onDelete={can("leads.delete") ? handleDelete : undefined}
        />
        <Pagination
          page={filters.page}
          totalPages={data?.totalPages ?? 1}
          onChange={(page) => setFilters({ ...filters, page })}
        />
      </section>

      {drawer && (
        <EditLeadDrawer
          key={drawer.lead.id}
          lead={drawer.lead}
          readOnly={drawer.readOnly}
          onClose={() => setDrawer(null)}
          onSaved={(message) => {
            setDrawer(null);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
}

export function StatusLeadsPage() {
  const { status } = useParams();
  return <ManageLeadsPage key={status} statusSlug={status} />;
}
