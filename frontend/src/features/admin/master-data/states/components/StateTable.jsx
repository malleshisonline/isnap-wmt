import { Eye, SquarePen, Trash2 } from "lucide-react";

const th = "whitespace-nowrap px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95";

export default function StateTable({ states, startIndex, loading, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "State Name", "Status", "Action"].map((heading) => (
              <th key={heading} scope="col" className={th}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, index) => (
            <tr key={index}>
              <td colSpan={4} className="p-3"><div className="h-12 animate-pulse rounded-lg bg-field" /></td>
            </tr>
          ))}
          {!loading && states.length === 0 && (
            <tr><td colSpan={4} className="p-12 text-center text-muted">No states found.</td></tr>
          )}
          {!loading && states.map((state, index) => (
            <tr key={state.id} className="border-t border-line transition-colors hover:bg-field/50">
              <td className={td}>{startIndex + index + 1}</td>
              <td className={td}>{state.name}</td>
              <td className={td}>
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${state.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}>
                  {state.status === "ACTIVE" ? "Active" : "Inactive"}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-center gap-2">
                  <button aria-label={`View ${state.name}`} onClick={() => onView(state)} className={`${action} bg-field text-ink`}>
                    <Eye size={16} />
                  </button>
                  {onEdit && (
                    <button aria-label={`Edit ${state.name}`} onClick={() => onEdit(state)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}>
                    <SquarePen size={16} />
                  </button>
                  )}
                  {onDelete && (
                    <button aria-label={`Delete ${state.name}`} onClick={() => onDelete(state)} className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}>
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
  );
}
