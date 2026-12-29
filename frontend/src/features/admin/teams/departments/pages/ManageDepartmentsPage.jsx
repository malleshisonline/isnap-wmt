import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import ConfirmDialog from "../../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import { errorMessage } from "../../../../../lib/errorMessage";
import DepartmentDrawer from "../components/DepartmentDrawer";
import DepartmentsTable from "../components/DepartmentsTable";
import { useDeleteDepartment,useDepartmentsQuery } from "../hooks/useDepartments";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import { useBasePath } from "../../../../auth/hooks/useBasePath";
import { toast } from "../../../../../lib/toast";

const LIMIT = 10;

export default function ManageDepartmentsPage() {
  const { can } = usePermissions();
  const base = useBasePath();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", page: 1 });
  const [drawer, setDrawer] = useState(null); // { departmentId, readOnly }
  const [deleting, setDeleting] = useState(null); // department to delete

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
        toast.success("Department deleted.");
      },
    });

  const control =
    "h-12 w-full max-w-lg flex-1 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-5">
      <PageHeader title="Manage Departments" actionLabel="Add Department" actionTo={can("teams.create") ? `${base}/teams/department/add` : undefined} actionIcon={CirclePlus} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ search, page: 1 });
        }}
        className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <input
          type="search"
          aria-label="Search departments"
          placeholder="Search by department name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={control}
        />
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]">
          <Search size={20} />
        </button>
        <button
          type="button"
          aria-label="Reset search"
          onClick={() => {
            setSearch("");
            setFilters({ search: "", page: 1 });
          }}
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted transition hover:bg-gray-100"
        >
          <RefreshCw size={18} />
        </button>
      </form>

      {isError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40">{errorMessage(error, "Couldn't load departments.")}</p>}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Department directory</h2>
            <p className="mt-1 text-xs text-muted">Review department managers and team members.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.count ?? data?.departments?.length ?? 0} departments
          </span>
        </div>
        <DepartmentsTable
          departments={data?.departments ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          onView={(d) => setDrawer({ departmentId: d.id, readOnly: true })}
          onEdit={can("teams.edit") ? (d) => setDrawer({ departmentId: d.id, readOnly: false }) : undefined}
          onDelete={can("teams.delete") ? askDelete : undefined}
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
            toast.success(message);
          }}
        />
      )}
    </div>
  );
}