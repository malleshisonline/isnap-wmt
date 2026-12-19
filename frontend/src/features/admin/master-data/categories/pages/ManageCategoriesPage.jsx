import { CirclePlus, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import ConfirmDialog from "../../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../../components/ui/PageHeader";
import Pagination from "../../../../../components/ui/Pagination";
import { errorMessage } from "../../../../../lib/errorMessage";
import CategoriesTable from "../components/CategoriesTable";
import CategoryDrawer from "../components/CategoryDrawer";
import { useCategoriesQuery,useDeleteCategory,useEditCategory } from "../hooks/useCategories";
import { CATEGORY_STATUSES } from "../schemas/categorySchema";

const LIMIT = 10;
const EMPTY = { search: "", status: "" };

export default function ManageCategoriesPage() {
  const location = useLocation();
  const [filters, setFilters] = useState({ ...EMPTY, page: 1 });
  const [draft, setDraft] = useState(EMPTY);
  const [drawer, setDrawer] = useState(null); // { category, readOnly }
  const [deleting, setDeleting] = useState(null);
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

  const control = "h-12 rounded-md border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]";
  const banner = "rounded-md bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40";

  return (
    <div className="space-y-3">
      <PageHeader title="Manage Categories" actionLabel="Add Category" actionTo="/admin/master-data/categories/add" actionIcon={CirclePlus} />

      <form
        onSubmit={(e) => { e.preventDefault(); setFilters({ ...draft, page: 1 }); }}
        className="flex flex-wrap gap-3 rounded-md bg-surface p-4"
      >
        <input type="search" aria-label="Search categories" placeholder="Search" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} className={`${control} w-full max-w-sm flex-1`} />
        <select aria-label="Filter by status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className={`${control} w-48`}>
          <option value="">Select Status</option>
          {CATEGORY_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-md bg-[#3fa535] text-white"><Search size={20} /></button>
        <button type="button" aria-label="Reset filters" onClick={() => { setDraft(EMPTY); setFilters({ ...EMPTY, page: 1 }); }} className="grid h-12 w-14 cursor-pointer place-items-center rounded-md border border-line bg-field text-muted"><RefreshCw size={18} /></button>
      </form>

      {notice && (
        <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-900/30 dark:text-green-300">
          {notice}<button onClick={() => setNotice("")} className="cursor-pointer" aria-label="Dismiss">✕</button>
        </p>
      )}
      {toggle.isError && <p role="alert" className={banner}>{errorMessage(toggle.error)}</p>}
      {isError && <p role="alert" className={banner}>{errorMessage(error, "Couldn't load categories.")}</p>}

      <section className="min-h-[28rem] rounded-md bg-surface">
        <CategoriesTable
          categories={data?.categories ?? []}
          startIndex={(filters.page - 1) * LIMIT}
          loading={isPending}
          menuItems={menuItems}
          onView={(c) => setDrawer({ category: c, readOnly: true })}
          onEdit={(c) => setDrawer({ category: c, readOnly: false })}
          onDelete={askDelete}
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
        />
      )}
    </div>
  );
}