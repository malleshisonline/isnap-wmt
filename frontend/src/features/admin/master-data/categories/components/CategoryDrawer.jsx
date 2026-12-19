import Drawer from "../../../../../components/ui/Drawer";
import { errorMessage } from "../../../../../lib/errorMessage";
import { fileUrl } from "../../../teams/employees/api/uploadApi";
import { useEditCategory } from "../hooks/useCategories";
import { CATEGORY_STATUSES, toPayload,toFormValues } from "../schemas/categorySchema";
import CategoryForm from "./CategoryForm";

function Details({ category, onClose }) {
  const status = CATEGORY_STATUSES.find((s) => s.value === category.status);
  return (
    <div className="flex min-h-full flex-col">
      <dl className="grid gap-5 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">Category Name</dt>
          <dd className="mt-1 text-sm text-ink">{category.name}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Category Status</dt>
          <dd className="mt-1">
            <span className={`inline-block rounded px-3 py-1 text-xs ${status?.className ?? ""}`}>{status?.label ?? category.status}</span>
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">Sample CSV File</dt>
          <dd className="mt-1 text-sm">
            {category.csvUrl ? (
              <a href={fileUrl(category.csvUrl)} target="_blank" rel="noopener noreferrer" className="text-[#3fa535] underline">View file</a>
            ) : "-"}
          </dd>
        </div>
      </dl>
      <div className="mt-auto flex justify-end pt-10">
        <button onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Close</button>
      </div>
    </div>
  );
}

export default function CategoryDrawer({ category, readOnly, onClose, onSaved }) {
  const edit = useEditCategory();

  return (
    <Drawer title={readOnly ? "Category Details" : "Edit Category"} onClose={onClose}>
      {readOnly ? (
        <Details category={category} onClose={onClose} />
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