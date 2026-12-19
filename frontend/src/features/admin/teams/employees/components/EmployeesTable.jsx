import { Eye, SquarePen, Trash2 } from "lucide-react";
import { ACCOUNT_STATUSES } from "../schemas/employeesSchema";

const th = "px-3 py-4 text-center text-sm font-semibold text-ink";
const td = "px-3 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

export default function EmployeesTable({ employees, startIndex, loading, onView, onEdit, onDelete }) {
  console.log("EmployeesTable rendered",employees);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "Employee ID", "Name", "Email Id", "Mobile Number", "Designation", "Department", "Status", "Action"].map((h) => (
              <th key={h} scope="col" className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, i) => (
            <tr key={i}><td colSpan={9} className="p-3"><div className="h-8 animate-pulse rounded bg-field" /></td></tr>
          ))}
          {!loading && employees.length === 0 && (
            <tr><td colSpan={9} className="p-10 text-center text-muted">No employees found.</td></tr>
          )}
          {!loading && employees.map((e, i) => {
            const status = ACCOUNT_STATUSES[e.accountStatus];
            return (
              <tr key={e.id} className="even:bg-thead/70">
                <td className={td}>{startIndex + i + 1}</td>
                <td className={td}>{e.employeeId ?? "-"}</td>
                <td className={td}>{e.fullName}</td>
                <td className={td}>{e.email}</td>
                <td className={td}>{e.mobileNumber ?? "-"}</td>
                <td className={td}>{e.designation ?? "-"}</td>
                <td className={td}>{e.departmentName ?? "-"}</td>
                <td className={td}>
                  {status ? <span className={`inline-block rounded px-3 py-1 text-xs ${status.className}`}>{status.label}</span> : "-"}
                </td>
                <td className="px-3 py-3">
                  <div className="flex justify-center gap-2">
                    <button aria-label={`View ${e.fullName}`} onClick={() => onView(e)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                    <button aria-label={`Edit ${e.fullName}`} onClick={() => onEdit(e)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
                    <button aria-label={`Delete ${e.fullName}`} onClick={() => onDelete(e)} className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}><Trash2 size={16} /></button>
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