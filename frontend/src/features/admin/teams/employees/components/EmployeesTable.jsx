import { Eye, SquarePen, Trash2 } from "lucide-react";

const th = "px-3 py-4 text-center text-sm font-semibold text-ink";
const td = "px-3 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

export default function EmployeesTable({ employees, startIndex, loading, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "Employee ID", "Name", "Email Id", "Mobile Number", "Designation", "Department", "Action"].map((h) => (
              <th key={h} scope="col" className={`${th} whitespace-nowrap uppercase tracking-wide text-xs`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              <td colSpan={8} className="p-3">
                <div className="h-12 animate-pulse rounded-lg bg-field" />
              </td>
            </tr>
          ))}
          {!loading && employees.length === 0 && (
            <tr><td colSpan={8} className="p-12 text-center text-muted">No employees found.</td></tr>
          )}
          {!loading && employees.map((e, i) => {
            return (
              <tr key={e.id} className="border-t border-line transition-colors hover:bg-field/50">
                <td className={td}>{startIndex + i + 1}</td>
                <td className={td}>{e.employeeId ?? "-"}</td>
                <td className="px-4 py-3 text-left">
                  <div className="flex min-w-40 items-center gap-3 pl-15">
                    {e.profilePhotoUrl ? (
                      <img
                        src={e.profilePhotoUrl}
                        alt=""
                        loading="lazy"
                        className="size-9 shrink-0 rounded-full border border-line object-cover"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-green-50 text-xs font-semibold text-[#268b1a]"
                      >
                        {initials(e.fullName) || "?"}
                      </div>
                    )}
                    <span className="truncate font-medium text-ink">{e.fullName || "Unnamed employee"}</span>
                  </div>
                </td>
                <td className={td}>{e.email}</td>
                <td className={td}>{e.mobileNumber ?? "-"}</td>
                <td className={td}>{e.designation ?? "-"}</td>
                <td className={td}>{e.departmentName ?? "-"}</td>
                <td className="px-3 py-3">
                  <div className="flex justify-center gap-2">
                    <button aria-label={`View ${e.fullName}`} onClick={() => onView(e)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                    {onEdit && (
                      <button aria-label={`Edit ${e.fullName}`} onClick={() => onEdit(e)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
                    )}
                    {/* <button aria-label={`Delete ${e.fullName}`} onClick={() => onDelete(e)} className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}><Trash2 size={16} /></button> */}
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