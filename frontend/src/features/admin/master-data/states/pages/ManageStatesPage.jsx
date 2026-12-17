import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import AddStateDrawer from "../components/AddStateDrawer";
import EditStateDrawer from "../components/EditStateDrawer";
import StateTable from "../components/StateTable";
import { stateErrorMessage, useDeleteState, useStatesQuery } from "../hooks/useStates";

const LIMIT = 10;

export default function ManageStatesPage() {
  const [filters, setFilters] = useState({ search: "", status: "", page: 1 });
  const [draftSearch, setDraftSearch] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [drawer, setDrawer] = useState(null);
  const [showAddState, setShowAddState] = useState(false);
  const [notice, setNotice] = useState("");
  const remove = useDeleteState();
  const queryParams = {
    ...filters,
    status: filters.status || undefined,
    limit: LIMIT,
  };
  const { data, isPending, isError, error } = useStatesQuery(queryParams);

  const applyFilters = (event) => {
    event.preventDefault();
    setFilters({
      search: draftSearch.trim(),
      status: draftStatus,
      page: 1,
    });
  };
  const resetFilters = () => {
    setDraftSearch("");
    setDraftStatus("");
    setFilters({ search: "", status: "", page: 1 });
  };
  const handleDelete = (state) => {
    if (!window.confirm(`Delete ${state.name}? States used by sellers cannot be deleted.`)) return;

    remove.mutate(state.id, {
      onSuccess: () => {
        setFilters((current) => ({ ...current, page: 1 }));
        setNotice("State deleted.");
      },
    });
  };

  const control =
    "h-12 rounded-md border border-gray-200 bg-[#f5f7fb] px-4 text-sm outline-none focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-3">
      <PageHeader
        title="Manage States"
        actionLabel="Add State"
        actionOnClick={() => setShowAddState(true)}
        actionIcon={CirclePlus}
      />

      <form onSubmit={applyFilters} className="flex flex-wrap gap-3 rounded-md bg-white p-4">
        <input
          type="search"
          aria-label="Search states by name"
          placeholder="Search by state name"
          value={draftSearch}
          onChange={(event) => setDraftSearch(event.target.value)}
          className={`${control} w-full max-w-sm flex-1`}
        />
        <select
          aria-label="Filter states by status"
          value={draftStatus}
          onChange={(event) => setDraftStatus(event.target.value)}
          className={`${control} w-44 cursor-pointer`}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button type="submit" aria-label="Apply filters" className="grid h-12 w-14 cursor-pointer place-items-center rounded-md bg-[#3fa535] text-white">
          <Search size={20} />
        </button>
        <button type="button" onClick={resetFilters} aria-label="Reset filters" className="grid h-12 w-14 cursor-pointer place-items-center rounded-md border border-gray-200 bg-gray-50 text-gray-600">
          <RefreshCw size={18} />
        </button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
          {notice}
          <button type="button" onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {isError && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">
          {stateErrorMessage(error, "Couldn't load states.")}
        </p>
      )}
      {remove.isError && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">
          {stateErrorMessage(remove.error, "Couldn't delete state.")}
        </p>
      )}

      <section className="min-h-[28rem] rounded-md bg-white">
        <StateTable
          states={data?.states ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(state) => setDrawer({ state, readOnly: true })}
          onEdit={(state) => setDrawer({ state, readOnly: false })}
          onDelete={handleDelete}
        />
        <Pagination
          page={filters.page}
          totalPages={data?.pagination?.totalPages ?? 1}
          onChange={(page) => setFilters({ ...filters, page })}
        />
      </section>

      {drawer && (
        <EditStateDrawer
          key={drawer.state.id}
          state={drawer.state}
          readOnly={drawer.readOnly}
          onClose={() => setDrawer(null)}
          onSaved={(message) => {
            setDrawer(null);
            setNotice(message);
          }}
        />
      )}
      {showAddState && (
        <AddStateDrawer
          onClose={() => setShowAddState(false)}
          onCreated={(message) => {
            setShowAddState(false);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
}
