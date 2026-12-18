import { Eye, SquarePen, Trash2 } from "lucide-react";

const th = "px-4 py-4 text-center text-sm font-semibold text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

export default function DepartmentsTable({ departments, startIndex, loading, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "Department Name", "Manager", "Employees", "Description", "Action"].map((h) => (
              <th key={h} scope="col" className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, i) => (
            <tr key={i}><td colSpan={6} className="p-3"><div className="h-8 animate-pulse rounded bg-field" /></td></tr>
          ))}

          {!loading && departments.length === 0 && (
            <tr><td colSpan={6} className="p-10 text-center text-muted">No departments found.</td></tr>
          )}

          {!loading && departments.map((d, i) => (
            <tr key={d.id} className="even:bg-thead/70">
              <td className={td}>{startIndex + i + 1}</td>
              <td className={td}>{d.name}</td>
              <td className={td}>{d.manager?.user?.name ?? "-"}</td>
              <td className={td}>{d.employeeCount}</td>
              <td className={`${td} max-w-56 truncate`}>{d.description ?? "-"}</td>
              <td className="px-4 py-3">
                <div className="flex justify-center gap-2">
                  <button aria-label={`View ${d.name}`} onClick={() => onView(d)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                  <button aria-label={`Edit ${d.name}`} onClick={() => onEdit(d)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
                  <button aria-label={`Delete ${d.name}`} onClick={() => onDelete(d)} className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}><Trash2 size={16} /></button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}