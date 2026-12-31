import { zodResolver } from "@hookform/resolvers/zod";
import { CirclePlus, SquarePen, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import Drawer from "../../../../components/ui/Drawer";
import PageHeader from "../../../../components/ui/PageHeader";
import Pagination from "../../../../components/ui/Pagination";
import { usePermissions } from "../../../auth/hooks/usePermissions";
import DeleteDialog from "./DeleteDialog";
import { errorMessage } from "./resource";
import { toast, toastFormErrors } from "../../../../lib/toast";
import Loading from "../../../../components/ui/Loading";

const LIMIT = 10;
const control = "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]";
const cell = "px-4 py-4 text-center text-sm text-muted";

function RecordForm({ record, config, onClose, onSaved }) {
  const { mutate, isPending, error } = config.resource.useSave();
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(config.schema),
    defaultValues: record ? config.toForm(record) : config.empty,
  });

  const submit = (values) =>
    mutate(
      { id: record?.id, payload: config.toPayload(values) },
      { onSuccess: () => onSaved(`${config.noun} "${values.name}" saved.`) },
    );

  return (
    <form noValidate onSubmit={handleSubmit(submit, toastFormErrors)} className="flex min-h-full flex-col">
      <div className="grid gap-5 md:grid-cols-2">{config.renderFields(register, errors, record)}</div>
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{errorMessage(error)}</p>}
      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button type="button" onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Cancel</button>
        <button type="submit" disabled={isPending} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
          {isPending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}

export default function CatalogueListPage({ config }) {
  const { can } = usePermissions();
  const canEdit = can("master-data.edit");
  const canDelete = can("master-data.delete");
  const [filters, setFilters] = useState({ search: "", status: "", page: 1 });
  const [drawer, setDrawer] = useState(null); // { record } or null
  const [deleting, setDeleting] = useState(null);
  const { data, isPending, error } = config.resource.useList({ ...filters, limit: LIMIT });
  const status = config.resource.useStatus();
  const remove = config.resource.useDelete();
  const rows = data?.[config.itemsKey] ?? [];
  const span = config.columns.length + 2;
  const toggleStatus = (row) => {
    const next = row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    status.mutate({ id: row.id, status: next }, {
      onSuccess: () => toast.success(`${row.name} is now ${next === "ACTIVE" ? "active" : "inactive"}.`),
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={config.title}
        actionLabel={`Add ${config.noun}`}
        actionOnClick={can("master-data.create") ? () => setDrawer({}) : undefined}
        actionIcon={CirclePlus}
      />

      <div className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm">
        <input
          type="search"
          aria-label="Search"
          placeholder={`Search ${config.title.toLowerCase()}`}
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
          className={`${control} w-full max-w-lg flex-1`}
        />
        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
          className={`${control} w-full sm:w-48`}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {(error || status.error) && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">{errorMessage(error || status.error)}</p>
      )}

      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead className="bg-thead">
              <tr>
                {[...config.columns.map((c) => c.label), "Status", "Action"].map((label) => (
                  <th key={label} scope="col" className="px-4 py-4 text-center text-xs font-semibold text-ink">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isPending && <tr><td colSpan={span} className="p-10 text-center text-muted"><Loading /></td></tr>}
              {!isPending && rows.length === 0 && (
                <tr><td colSpan={span} className="p-10 text-center text-muted">Nothing here yet. Add your first {config.noun.toLowerCase()}.</td></tr>
              )}
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-line">
                  {config.columns.map((c) => <td key={c.label} className={cell}>{c.render(row)}</td>)}
                  <td className={cell}>
                    <button
                      type="button"
                      disabled={!canEdit || status.isPending}
                      title={canEdit ? "Change status" : undefined}
                      onClick={() => toggleStatus(row)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium disabled:cursor-default ${row.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}
                    >
                      {row.status === "ACTIVE" ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td className={cell}>
                    <div className="flex justify-center gap-2">
                      {canEdit && (
                        <button type="button" aria-label={`Edit ${row.name}`} onClick={() => setDrawer({ record: row })} className="cursor-pointer rounded-lg bg-orange-50 p-2 text-orange-500">
                          <SquarePen size={16} />
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" aria-label={`Delete ${row.name}`} onClick={() => setDeleting(row)} className="cursor-pointer rounded-lg bg-red-50 p-2 text-red-500 dark:bg-red-950/40">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={filters.page} totalPages={data?.pagination?.totalPages ?? 1} onChange={(page) => setFilters({ ...filters, page })} />
      </section>

      {deleting && (
        <DeleteDialog
          noun={config.noun.toLowerCase()}
          name={deleting.name}
          mutation={remove}
          target={deleting.id}
          onClose={() => setDeleting(null)}
          // Deleting the only row of the last page would leave an empty page
          onDeleted={() => rows.length === 1 && filters.page > 1 && setFilters({ ...filters, page: filters.page - 1 })}
        />
      )}

      {drawer && (
        <Drawer title={`${drawer.record ? "Edit" : "Add"} ${config.noun}`} onClose={() => setDrawer(null)}>
          <RecordForm
            record={drawer.record}
            config={config}
            onClose={() => setDrawer(null)}
            onSaved={(message) => { setDrawer(null); toast.success(message); }}
          />
        </Drawer>
      )}
    </div>
  );
}

