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

const LIMIT = 10;
const EMPTY = { search: "", designation: "" };

export default function ManageEmployeesPage() {
  const location = useLocation();
  const [filters, setFilters] = useState({ ...EMPTY, page: 1 });
  const [draft, setDraft] = useState(EMPTY);
  const [drawer, setDrawer] = useState(null); // { employeeId, readOnly }
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const { data, isPending, isError, error } = useEmployeesQuery({ ...filters, limit: LIMIT });
  console.log("ManageEmployeesPage rendered",data,filters);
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

  const control = "h-12 rounded-md border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-3">
      <PageHeader title="Manage Employees" actionLabel="Add Employee" actionTo="/admin/teams/employees/add" actionIcon={CirclePlus} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ ...draft, page: 1 });
        }}
        className="flex flex-wrap gap-3 rounded-md bg-surface p-4"
      >
        <input type="search" aria-label="Search employees" placeholder="Search" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} className={`${control} w-full max-w-sm flex-1`} />
        <select aria-label="Filter by designation" value={draft.designation} onChange={(e) => setDraft({ ...draft, designation: e.target.value })} className={`${control} w-48`}>
          <option value="">All designations</option>
          {DESIGNATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-md bg-[#3fa535] text-white"><Search size={20} /></button>
        <button type="button" aria-label="Reset filters" onClick={() => { setDraft(EMPTY); setFilters({ ...EMPTY, page: 1 }); }} className="grid h-12 w-14 cursor-pointer place-items-center rounded-md border border-line bg-field text-muted"><RefreshCw size={18} /></button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-900/30 dark:text-green-300">
          {notice}<button onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {isError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40">{errorMessage(error, "Couldn't load employees.")}</p>}

      <section className="min-h-[28rem] rounded-md bg-surface">
        <EmployeesTable
          employees={data?.employees ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(e) => setDrawer({ employeeId: e.id, readOnly: true })}
          onEdit={(e) => setDrawer({ employeeId: e.id, readOnly: false })}
          onDelete={askDelete}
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