import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import ConfirmDialog from "../../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import { errorMessage } from "../../../../../lib/errorMessage";
import DepartmentDrawer from "../components/DepartmentDrawer";
import DepartmentsTable from "../components/DepartmentsTable";
import { useDeleteDepartment,useDepartmentsQuery } from "../hooks/useDepartments";

const LIMIT = 10;

export default function ManageDepartmentsPage() {
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", page: 1 });
  const [drawer, setDrawer] = useState(null); // { departmentId, readOnly }
  const [deleting, setDeleting] = useState(null); // department to delete
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const { data, isPending, isError, error } = useDepartmentsQuery({ ...filters, limit: LIMIT });
  const remove = useDeleteDepartment();

  const askDelete = (department) => {
    remove.reset();
    setDeleting(department);
  };
  const confirmDelete = () =>
    remove.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        setNotice("Department deleted.");
      },
    });

  return (
    <div className="space-y-3">
      <PageHeader title="Manage Departments" actionLabel="Add Department" actionTo="/admin/teams/department/add" actionIcon={CirclePlus} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ search, page: 1 });
        }}
        className="flex flex-wrap gap-3 rounded-md bg-surface p-4"
      >
        <input
          type="search"
          aria-label="Search departments"
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-12 w-full max-w-sm flex-1 rounded-md border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]"
        />
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-md bg-[#3fa535] text-white">
          <Search size={20} />
        </button>
        <button
          type="button"
          aria-label="Reset search"
          onClick={() => {
            setSearch("");
            setFilters({ search: "", page: 1 });
          }}
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-md border border-line bg-field text-muted"
        >
          <RefreshCw size={18} />
        </button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-900/30 dark:text-green-300">
          {notice}
          <button onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {isError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40">{errorMessage(error, "Couldn't load departments.")}</p>}

      <section className="min-h-[28rem] rounded-md bg-surface">
        <DepartmentsTable
          departments={data?.departments ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(d) => setDrawer({ departmentId: d.id, readOnly: true })}
          onEdit={(d) => setDrawer({ departmentId: d.id, readOnly: false })}
          onDelete={askDelete}
        />
        <Pagination
          page={filters.page}
          totalPages={data?.pagination?.totalPages ?? 1}
          onChange={(page) => setFilters({ ...filters, page })}
        />
      </section>

      {deleting && (
        <ConfirmDialog
          title="Delete this department?"
          description={`${deleting.name} will be deleted. Its ${deleting.employeeCount} employee(s) stay in the system but won't belong to a department. This can't be undone.`}
          confirmLabel="Delete"
          pendingLabel="Deleting..."
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}

      {drawer && (
        <DepartmentDrawer
          key={drawer.departmentId}
          departmentId={drawer.departmentId}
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