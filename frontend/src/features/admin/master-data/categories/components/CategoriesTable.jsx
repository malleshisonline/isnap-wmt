import { Eye, FileSpreadsheet, SquarePen, Trash2 } from "lucide-react";
import RowMenu from "../../../../../components/ui/RowMenu";
import { fileUrl } from "../../../teams/employees/api/uploadApi";
import { CATEGORY_STATUSES } from "../schemas/categorySchema";

const th = "px-4 py-4 text-center text-sm font-semibold text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

export default function CategoriesTable({ categories, startIndex, loading, menuItems, onView, onEdit, onDelete }) {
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
            <tr key={i}><td colSpan={5} className="p-3"><div className="h-8 animate-pulse rounded bg-field" /></td></tr>
          ))}
          {!loading && categories.length === 0 && (
            <tr><td colSpan={5} className="p-10 text-center text-muted">No categories found.</td></tr>
          )}
          {!loading && categories.map((c, i) => {
            const status = CATEGORY_STATUSES.find((s) => s.value === c.status);
            return (
              <tr key={c.id} className="even:bg-thead/70">
                <td className={td}>{startIndex + i + 1}</td>
                <td className={td}>{c.name}</td>
                <td className={td}>
                  {c.csvUrl ? (
                    <a href={fileUrl(c.csvUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#3fa535]">
                      <FileSpreadsheet size={22} aria-hidden="true" /> view
                    </a>
                  ) : "-"}
                </td>
                <td className={td}>
                  <span className={`inline-block rounded px-3 py-1 text-xs ${status?.className ?? ""}`}>{status?.label ?? c.status}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button aria-label={`View ${c.name}`} onClick={() => onView(c)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                    <button aria-label={`Edit ${c.name}`} onClick={() => onEdit(c)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
                    <button aria-label={`Delete ${c.name}`} onClick={() => onDelete(c)} className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}><Trash2 size={16} /></button>
                    <RowMenu items={menuItems(c)} />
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