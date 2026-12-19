import Drawer from "../../../../../components/ui/Drawer";
import { Download, Eye, FileSpreadsheet } from "lucide-react";
import { errorMessage } from "../../../../../lib/errorMessage";
import { fileUrl } from "../../../teams/employees/api/uploadApi";
import { useEditCategory } from "../hooks/useCategories";
import { CATEGORY_STATUSES, toPayload,toFormValues } from "../schemas/categorySchema";
import CategoryForm from "./CategoryForm";

function Details({ category, onClose, onPreview }) {
  const status = CATEGORY_STATUSES.find((s) => s.value === category.status);
  return (
    <div className="flex min-h-full flex-col gap-5">
      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Category name</p>
            <h3 className="mt-2 text-lg font-semibold text-ink">{category.name}</h3>
          </div>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${category.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}>
            {status?.label ?? category.status}
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-green-50 text-[#268b1a]">
            <FileSpreadsheet size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">Sample CSV file</h3>
            <p className="mt-1 text-sm text-muted">
              {category.csvUrl ? "Preview the template or download a copy." : "No CSV file has been added."}
            </p>
          </div>
        </div>
        {category.csvUrl && (
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => onPreview(category)} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#3fa535] px-4 text-sm font-medium text-white transition hover:bg-[#368f2d]">
              <Eye size={16} aria-hidden="true" /> Preview CSV
            </button>
            <a href={fileUrl(category.csvUrl)} download className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-field px-4 text-sm font-medium text-ink transition hover:bg-gray-100">
              <Download size={16} aria-hidden="true" /> Download CSV
            </a>
          </div>
        )}
      </section>

      <div className="mt-auto flex justify-end pt-5">
        <button type="button" onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-lg border border-line bg-field px-6 text-sm text-ink transition hover:bg-gray-100">Close</button>
      </div>
    </div>
  );
}

export default function CategoryDrawer({ category, readOnly, onClose, onSaved, onPreview }) {
  const edit = useEditCategory();

  return (
    <Drawer title={readOnly ? "Category Details" : "Edit Category"} onClose={onClose}>
      {readOnly ? (
        <Details category={category} onClose={onClose} onPreview={onPreview} />
      ) : (
        <CategoryForm
          category={category}
          defaultValues={toFormValues(category)}
          isSubmitting={edit.isPending}
          submitLabel="Save Changes"
          serverError={edit.error && errorMessage(edit.error)}
          onCancel={onClose}
          onSubmit={(values, file) =>
            edit.mutate({ id: category.id, payload: toPayload(values), file }, { onSuccess: () => onSaved("Category updated.") })
          }
        />
      )}
    </Drawer>
  );
}