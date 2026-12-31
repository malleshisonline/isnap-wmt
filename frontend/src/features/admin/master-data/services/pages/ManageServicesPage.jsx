import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import DeleteDialog from "../../catalogue-shared/DeleteDialog";
import AddServicePage from "../components/AddServicePage";
import EditServiceDrawer from "../components/EditServiceDrawer";
import ServiceTable from "../components/ServiceTable";
import { serviceErrorMessage, useDeleteService, useServiceOptions, useServiceStatus } from "../hooks/useServices";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import { toast } from "../../../../../lib/toast";

const LIMIT = 10;
const EMPTY = { search: "", status: "", page: 1 };

export default function ManageServicesPage() {
  const { can } = usePermissions();
  const [filters, setFilters] = useState(EMPTY);
  const [draftSearch, setDraftSearch] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [drawer, setDrawer] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [showAddService, setShowAddService] = useState(false);
  const { data, isPending, isError, error } = useServiceOptions({ ...filters, limit: LIMIT });
  const status = useServiceStatus();
  const remove = useDeleteService();

  const applySearch = (event) => {
    event.preventDefault();
    setFilters({ search: draftSearch.trim(), status: draftStatus, page: 1 });
  };
  const resetSearch = () => {
    setDraftSearch("");
    setDraftStatus("");
    setFilters(EMPTY);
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

      <form onSubmit={applySearch} className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm">
        <input
          type="search"
          aria-label="Search services"
          placeholder="Search by service name or code"
          value={draftSearch}
          onChange={(e) => setDraftSearch(e.target.value)}
          className={`${control} w-full max-w-lg flex-1`}
        />
        <select
          aria-label="Filter by status"
          value={draftStatus}
          onChange={(e) => setDraftStatus(e.target.value)}
          className={`${control} w-full cursor-pointer sm:w-48`}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white hover:bg-[#368f2d]">
          <Search size={20} />
        </button>
        <button type="button" onClick={resetSearch} aria-label="Reset search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted">
          <RefreshCw size={18} />
        </button>
      </form>

      {(isError || status.isError) && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">
          {serviceErrorMessage(error || status.error, "Couldn't load services.")}
        </p>
      )}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Service directory</h2>
            <p className="mt-1 text-xs text-muted">Manage services, marketplaces and pricing plans.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.pagination?.total ?? 0} services
          </span>
        </div>
        <ServiceTable
          services={data?.services ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(service) => setDrawer({ serviceId: service.id, readOnly: true })}
          onEdit={can("master-data.edit") ? (service) => setDrawer({ serviceId: service.id, readOnly: false }) : undefined}
          onDelete={can("master-data.delete") ? setDeleting : undefined}
          onToggle={can("master-data.edit")
            ? (s) => {
                const next = s.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
                status.mutate({ id: s.id, status: next }, {
                  onSuccess: () => toast.success(`${s.name} is now ${next === "ACTIVE" ? "live" : "inactive"}.`),
                });
              }
            : undefined}
        />
        <Pagination
          page={filters.page}
          totalPages={data?.pagination?.totalPages ?? 1}
          onChange={(page) => setFilters({ ...filters, page })}
        />
      </section>

      {deleting && (
        <DeleteDialog
          noun="service"
          name={deleting.name}
          detail="Its pricing plans and task template go with it."
          mutation={remove}
          target={deleting.id}
          onClose={() => setDeleting(null)}
          // Deleting the only row of the last page would leave an empty page
          onDeleted={() => data?.services.length === 1 && filters.page > 1 && setFilters({ ...filters, page: filters.page - 1 })}
        />
      )}
      {drawer && (
        <EditServiceDrawer
          key={drawer.serviceId}
          {...drawer}
          onClose={() => setDrawer(null)}
        />
      )}
      {showAddService && (
        <AddServicePage
          onClose={() => setShowAddService(false)}
          onCreated={(service) => {
            setShowAddService(false);
            toast.success("Service created. Add its marketplaces and pricing plans to go live.");
            // Editing needs its own permission
            if (can("master-data.edit")) setDrawer({ serviceId: service.id, readOnly: false, initialTab: "marketplaces" });
          }}
        />
      )}
    </div>
  );
}
