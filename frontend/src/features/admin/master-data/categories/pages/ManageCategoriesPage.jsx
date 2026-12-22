import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import ConfirmDialog from "../../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import { errorMessage } from "../../../../../lib/errorMessage";
import CategoriesTable from "../components/CategoriesTable";
import CategoryDrawer from "../components/CategoryDrawer";
import CsvPreviewDialog from "../components/CsvPreviewDialog";
import { useCategoriesQuery,useDeleteCategory,useEditCategory } from "../hooks/useCategories";
import { CATEGORY_STATUSES } from "../schemas/categorySchema";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import { useBasePath } from "../../../../auth/hooks/useBasePath";

const LIMIT = 10;
const EMPTY = { search: "", status: "" };

export default function ManageCategoriesPage() {
  const { can } = usePermissions();
  const base = useBasePath();
  const location = useLocation();
  const [filters, setFilters] = useState({ ...EMPTY, page: 1 });
  const [draft, setDraft] = useState(EMPTY);
  const [drawer, setDrawer] = useState(null); // { category, readOnly }
  const [deleting, setDeleting] = useState(null);
  const [csvPreview, setCsvPreview] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const { data, isPending, isError, error } = useCategoriesQuery({ ...filters, limit: LIMIT });
  const remove = useDeleteCategory();
  const toggle = useEditCategory();

  const askDelete = (category) => {
    remove.reset();
    setDeleting(category);
  };
  const confirmDelete = () =>
    remove.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        setNotice("Category deleted.");
      },
    });

  // The ⋮ menu: switch a category between Active and In Active.
  const menuItems = (category) => {
    const next = category.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    return [{
      label: next === "ACTIVE" ? "Activate" : "Deactivate",
      onClick: () => toggle.mutate({ id: category.id, payload: { status: next } }, {
        onSuccess: () => setNotice(next === "ACTIVE" ? "Category activated." : "Category deactivated."),
      }),
    }];
  };

  const control =
    "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";

  return (
    <div className="space-y-5">
      <PageHeader title="Manage Categories" actionLabel="Add Category" actionTo={can("master-data.create") ? `${base}/master-data/categories/add` : undefined} actionIcon={CirclePlus} />

      <form
        onSubmit={(e) => { e.preventDefault(); setFilters({ ...draft, page: 1 }); }}
        className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <input type="search" aria-label="Search categories by name" placeholder="Search by category name" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} className={`${control} w-full max-w-lg flex-1`} />
        <select aria-label="Filter categories by status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className={`${control} w-full cursor-pointer sm:w-48`}>
          <option value="">All statuses</option>
          {CATEGORY_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button type="submit" aria-label="Apply filters" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]"><Search size={20} /></button>
        <button type="button" aria-label="Reset filters" onClick={() => { setDraft(EMPTY); setFilters({ ...EMPTY, page: 1 }); }} className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted transition hover:bg-gray-100"><RefreshCw size={18} /></button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
          {notice}<button type="button" onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {toggle.isError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">{errorMessage(toggle.error)}</p>}
      {isError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">{errorMessage(error, "Couldn't load categories.")}</p>}

      <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Category directory</h2>
            <p className="mt-1 text-xs text-muted">Manage product categories and their sample CSV files.</p>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {data?.pagination?.total ?? data?.categories?.length ?? 0} categories
          </span>
        </div>
        <CategoriesTable
          categories={data?.categories ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          menuItems={can("master-data.edit") ? menuItems : undefined}
          onView={(c) => setDrawer({ category: c, readOnly: true })}
          onPreview={setCsvPreview}
          onEdit={can("master-data.edit") ? (c) => setDrawer({ category: c, readOnly: false }) : undefined}
          onDelete={can("master-data.delete") ? askDelete : undefined}
        />
        <Pagination page={filters.page} totalPages={data?.pagination?.totalPages ?? 1} onChange={(page) => setFilters({ ...filters, page })} />
      </section>

      {deleting && (
        <ConfirmDialog
          title="Delete this category?"
          description={`${deleting.name} will be deleted permanently. This can't be undone.`}
          confirmLabel="Delete"
          pendingLabel="Deleting..."
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}

      {drawer && (
        <CategoryDrawer
          key={drawer.category.id}
          category={drawer.category}
          readOnly={drawer.readOnly}
          onClose={() => setDrawer(null)}
          onSaved={(message) => { setDrawer(null); setNotice(message); }}
          onPreview={setCsvPreview}
        />
      )}
      {csvPreview && <CsvPreviewDialog category={csvPreview} onClose={() => setCsvPreview(null)} />}
    </div>
  );
}