import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import ConfirmDialog from "../../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import { errorMessage } from "../../../../../lib/errorMessage";
import EmployeeDrawer from "../components/EmployeeDrawer";
import EmployeesTable from "../components/EmployeesTable";
import { useDeleteEmployee,useEmployeesQuery } from "../hooks/useemployees";
import { DESIGNATIONS } from "../schemas/employeesSchema";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import { useBasePath } from "../../../../auth/hooks/useBasePath";

const LIMIT = 10;
const EMPTY = { search: "", designation: "" };

export default function ManageEmployeesPage() {
  const { can } = usePermissions();
  const base = useBasePath();
  const location = useLocation();
  const [filters, setFilters] = useState({ ...EMPTY, page: 1 });
  const [draft, setDraft] = useState(EMPTY);
  const [drawer, setDrawer] = useState(null); // { employeeId, readOnly }
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const { data, isPending, isError, error } = useEmployeesQuery({ ...filters, limit: LIMIT });
  const remove = useDeleteEmployee();

  const askDelete = (employee) => {
    remove.reset();
    setDeleting(employee);
  };
  const confirmDelete = () =>
    remove.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        setNotice("Employee deleted.");
      },
    });

  const control = "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-5">
      <PageHeader title="Manage Employees" actionLabel="Add Employee" actionTo={can("teams.create") ? `${base}/teams/employees/add` : undefined} actionIcon={CirclePlus} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ ...draft, page: 1 });
        }}
        className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <input type="search" aria-label="Search employees" placeholder="Search by name, ID, email or mobile" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} className={`${control} w-full max-w-lg flex-1`} />
        <select aria-label="Filter by designation" value={draft.designation} onChange={(e) => setDraft({ ...draft, designation: e.target.value })} className={`${control} w-full sm:w-48`}>
          <option value="">All designations</option>
          {DESIGNATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]"><Search size={20} /></button>
        <button type="button" aria-label="Reset filters" onClick={() => { setDraft(EMPTY); setFilters({ ...EMPTY, page: 1 }); }} className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted transition hover:bg-gray-100"><RefreshCw size={18} /></button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-900/30 dark:text-green-300">
          {notice}<button onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {isError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40">{errorMessage(error, "Couldn't load employees.")}</p>}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Employee directory</h2>
            <p className="mt-1 text-xs text-muted">View and manage your team members.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.pagination?.total ?? data?.employees?.length ?? 0} employees
          </span>
        </div>
        <EmployeesTable
          employees={data?.employees ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(e) => setDrawer({ employeeId: e.id, readOnly: true })}
          onEdit={can("teams.edit") ? (e) => setDrawer({ employeeId: e.id, readOnly: false }) : undefined}
          onDelete={can("teams.delete") ? askDelete : undefined}
        />
        <Pagination page={filters.page} totalPages={data?.pagination?.totalPages ?? 1} onChange={(page) => setFilters({ ...filters, page })} />
      </section>

      {deleting && (
        <ConfirmDialog
          title="Delete this employee?"
          description={`${deleting.fullName} will be deleted permanently and removed from their department. This can't be undone.`}
          confirmLabel="Delete"
          pendingLabel="Deleting..."
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}

      {drawer && (
        <EmployeeDrawer
          key={drawer.employeeId}
          employeeId={drawer.employeeId}
          readOnly={drawer.readOnly}
          onClose={() => setDrawer(null)}
          onSaved={(message) => { setDrawer(null); setNotice(message); }}
        />
      )}
    </div>
  );
}