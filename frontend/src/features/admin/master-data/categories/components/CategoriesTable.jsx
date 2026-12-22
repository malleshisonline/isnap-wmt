import { Eye, FileSpreadsheet, SquarePen, Trash2 } from "lucide-react";
import RowMenu from "../../../../../components/ui/RowMenu";
import { CATEGORY_STATUSES } from "../schemas/categorySchema";

const th = "whitespace-nowrap px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95";

export default function CategoriesTable({ categories, startIndex, loading, menuItems, onView, onPreview, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "Category Name", "Sample CSV File", "Category Status", "Action"].map((h) => (
              <th key={h} scope="col" className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, i) => (
            <tr key={i}><td colSpan={5} className="p-3"><div className="h-12 animate-pulse rounded-lg bg-field" /></td></tr>
          ))}
          {!loading && categories.length === 0 && (
            <tr><td colSpan={5} className="p-12 text-center text-muted">No categories found.</td></tr>
          )}
          {!loading && categories.map((c, i) => {
            const status = CATEGORY_STATUSES.find((s) => s.value === c.status);
            return (
              <tr key={c.id} className="border-t border-line transition-colors hover:bg-field/50">
                <td className={td}>{startIndex + i + 1}</td>
                <td className={td}>{c.name}</td>
                <td className={td}>
                  {c.csvUrl ? (
                    <button type="button" aria-label={`Preview ${c.name} CSV`} onClick={() => onPreview(c)} className="inline-flex cursor-pointer items-center gap-2 text-[#3fa535] transition hover:text-[#268b1a]">
                      <FileSpreadsheet size={18} aria-hidden="true" /> Preview CSV
                    </button>
                  ) : "-"}
                </td>
                <td className={td}>
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${c.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}>{status?.label ?? c.status}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button type="button" aria-label={`View ${c.name}`} onClick={() => onView(c)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                    {onEdit && (
                      <button type="button" aria-label={`Edit ${c.name}`} onClick={() => onEdit(c)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
                    )}
                    {onDelete && (
                      <button type="button" aria-label={`Delete ${c.name}`} onClick={() => onDelete(c)} className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}><Trash2 size={16} /></button>
                    )}
                    {menuItems && <RowMenu items={menuItems(c)} />}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}