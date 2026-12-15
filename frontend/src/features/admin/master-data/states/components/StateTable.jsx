import { Eye, SquarePen, Trash2 } from "lucide-react";

const th = "px-4 py-4 text-center text-sm font-semibold text-gray-800";
const td = "px-4 py-4 text-center text-sm text-gray-600";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

export default function StateTable({ states, startIndex, loading, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead className="bg-[#f1f4f8]">
          <tr>
            {["S.no", "State Name", "Status", "Action"].map((heading) => (
              <th key={heading} scope="col" className={th}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, index) => (
            <tr key={index}>
              <td colSpan={4} className="p-3"><div className="h-8 animate-pulse rounded bg-gray-100" /></td>
            </tr>
          ))}
          {!loading && states.length === 0 && (
            <tr><td colSpan={4} className="p-10 text-center text-gray-500">No states found.</td></tr>
          )}
          {!loading && states.map((state, index) => (
            <tr key={state.id} className="even:bg-[#f1f4f8]/70">
              <td className={td}>{startIndex + index + 1}</td>
              <td className={td}>{state.name}</td>
              <td className={`${td} ${state.status === "ACTIVE" ? "text-green-600" : "text-gray-500"}`}>
                {state.status === "ACTIVE" ? "Active" : "Inactive"}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-center gap-2">
                  <button aria-label={`View ${state.name}`} onClick={() => onView(state)} className={`${action} bg-slate-100 text-slate-700`}>
                    <Eye size={16} />
                  </button>
                  <button aria-label={`Edit ${state.name}`} onClick={() => onEdit(state)} className={`${action} bg-orange-50 text-orange-500`}>
                    <SquarePen size={16} />
                  </button>
                  <button aria-label={`Delete ${state.name}`} onClick={() => onDelete(state)} className={`${action} bg-red-50 text-red-500`}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
