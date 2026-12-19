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
  useDepartmentsQuery,
} from "../hooks/useServices";

const LIMIT = 10;

export default function ManageServicesPage() {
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
  const departmentsQuery = useDepartmentsQuery();
  const departments = departmentsQuery.data?.departments ?? [];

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
    "h-12 rounded-md border border-gray-200 bg-[#f5f7fb] px-4 text-sm outline-none focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-3">
      <PageHeader
        title="Manage Services"
        actionLabel="Add Service"
        actionOnClick={() => setShowAddService(true)}
        actionIcon={CirclePlus}
      />

      <form
        onSubmit={applySearch}
        className="flex flex-wrap gap-3 rounded-md bg-white p-4"
      >
        <input
          type="search"
          aria-label="Search services"
          placeholder="Search by service name or code"
          value={draftSearch}
          onChange={(event) => setDraftSearch(event.target.value)}
          className={`${control} w-full max-w-sm flex-1`}
        />
        <select
          aria-label="Filter by status"
          value={draftStatus}
          onChange={(e) => setDraftStatus(e.target.value)}
          className={`${control} w-44 cursor-pointer`}
        >
          <option value="">Select Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">In-Active</option>
        </select>
        <button
          type="submit"
          aria-label="Search"
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-md bg-[#3fa535] text-white"
        >
          <Search size={20} />
        </button>
        <button
          type="button"
          onClick={resetSearch}
          aria-label="Reset search"
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-md border border-gray-200 bg-gray-50 text-gray-600"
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

      <section className="min-h-[28rem] rounded-md bg-white">
        <ServiceTable
          services={data?.services ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(service) => setDrawer({ service, readOnly: true })}
          onEdit={(service) => setDrawer({ service, readOnly: false })}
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
          departments={departments}
          departmentsLoading={departmentsQuery.isPending}
          departmentsError={
            departmentsQuery.isError
              ? serviceErrorMessage(departmentsQuery.error, "Couldn't load departments.")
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
          departments={departments}
          departmentsLoading={departmentsQuery.isPending}
          departmentsError={
            departmentsQuery.isError
              ? serviceErrorMessage(departmentsQuery.error, "Couldn't load departments.")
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
