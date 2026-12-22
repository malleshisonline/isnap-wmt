import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import AddServicePage from "../components/AddServicePage";
import EditServiceDrawer from "../components/EditServiceDrawer";
import ServiceTable from "../components/ServiceTable";
import {
  serviceErrorMessage,
  useServiceOptions,
} from "../hooks/useServices";
import { useDepartmentLookup } from "../../../teams/departments/hooks/useDepartments";
import { usePermissions } from "../../../../auth/hooks/usePermissions";

const LIMIT = 10;

export default function ManageServicesPage() {
  const { can } = usePermissions();
  const [filters, setFilters] = useState({ search: "", status: "", page: 1 });
  const [draftSearch, setDraftSearch] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [drawer, setDrawer] = useState(null);
  const [showAddService, setShowAddService] = useState(false);
  const [notice, setNotice] = useState("");
  const { data, isPending, isError, error } = useServiceOptions({
    ...filters,
    limit: LIMIT,
  });
  const teamsQuery = useDepartmentLookup();
  const teams = teamsQuery.data ?? [];

  const applySearch = (event) => {
    event.preventDefault();
    setFilters({
      search: draftSearch.trim(),
      status: draftStatus.trim(),
      page: 1,
    });
  };
  const resetSearch = () => {
    setDraftSearch("");
    setDraftStatus("")
    setFilters({ search: "", status:"",page: 1 });
  };

  const control =
    "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manage Services"
        actionLabel="Add Service"
        actionOnClick={can("master-data.create") ? () => setShowAddService(true) : undefined}
        actionIcon={CirclePlus}
      />

      <form
        onSubmit={applySearch}
        className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <input
          type="search"
          aria-label="Search services"
          placeholder="Search by service name or code"
          value={draftSearch}
          onChange={(event) => setDraftSearch(event.target.value)}
          className={`${control} w-full max-w-lg flex-1`}
        />
        <select
          aria-label="Filter by status"
          value={draftStatus}
          onChange={(e) => setDraftStatus(e.target.value)}
          className={`${control} w-full cursor-pointer sm:w-48`}
        >
          <option value="">Select Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">In-Active</option>
        </select>
        <button
          type="submit"
          aria-label="Search"
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]"
        >
          <Search size={20} />
        </button>
        <button
          type="button"
          onClick={resetSearch}
          aria-label="Reset search"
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
            type="button"
            onClick={() => setNotice("")}
            className="cursor-pointer"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </p>
      )}
      {isError && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {serviceErrorMessage(error, "Couldn't load services.")}
        </p>
      )}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Service directory</h2>
            <p className="mt-1 text-xs text-muted">Manage services, pricing and delivery timelines.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.pagination?.total ?? data?.services?.length ?? 0} services
          </span>
        </div>
        <ServiceTable
          services={data?.services ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(service) => setDrawer({ service, readOnly: true })}
          onEdit={can("master-data.edit") ? (service) => setDrawer({ service, readOnly: false }) : undefined}
        />
        <Pagination
          page={filters.page}
          totalPages={data?.pagination?.totalPages ?? 1}
          onChange={(page) => setFilters({ ...filters, page })}
        />
      </section>

      {drawer && (
        <EditServiceDrawer
          key={drawer.service.id}
          service={drawer.service}
          readOnly={drawer.readOnly}
          teams={teams}
          teamsLoading={teamsQuery.isPending}
          teamsError={
            teamsQuery.isError
              ? serviceErrorMessage(teamsQuery.error, "Couldn't load teams.")
              : ""
          }
          onClose={() => setDrawer(null)}
          onSaved={(message) => {
            setDrawer(null);
            setNotice(message);
          }}
        />
      )}
      {showAddService && (
        <AddServicePage
          teams={teams}
          teamsLoading={teamsQuery.isPending}
          teamsError={
            teamsQuery.isError
              ? serviceErrorMessage(teamsQuery.error, "Couldn't load teams.")
              : ""
          }
          onClose={() => setShowAddService(false)}
          onCreated={(message) => {
            setShowAddService(false);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
}
