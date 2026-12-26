import { EllipsisVertical, Eye, SquarePen, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SELLER_STATUSES } from "../schemas/sellerSchema";

const th = "whitespace-nowrap px-3 py-4 text-center text-xs font-semibold uppercase tracking-wide text-ink";
const td = "px-3 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40";

function RowMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-9 cursor-pointer place-items-center text-muted">
        <EllipsisVertical size={16} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-10 mt-1 w-44 rounded-lg border border-line bg-surface py-1 text-left shadow-lg">
          {items.map((item) => (
            <button key={item.label} role="menuitem" onClick={() => { setOpen(false); item.onClick(); }} className="block w-full cursor-pointer px-4 py-2 text-left text-sm text-ink hover:bg-hover">
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SellersTable({ sellers, startIndex, loading, menuItems, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "Business Name", "Spoc Name", "Email Id", "Spoc Number", "State & City", "Status", "Action"].map((h) => (
              <th key={h} scope="col" className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, i) => (
            <tr key={i}><td colSpan={8} className="p-3"><div className="h-12 animate-pulse rounded-lg bg-field" /></td></tr>
          ))}
          {!loading && sellers.length === 0 && (
            <tr><td colSpan={8} className="p-12 text-center text-muted">No sellers found.</td></tr>
          )}
          {!loading && sellers.map((seller, i) => {
            const p = seller.sellerProfile ?? {};
            const status = SELLER_STATUSES.find((s) => s.value === seller.accountStatus);
            const canDelete = seller.accountStatus === "INVITED";
            const actions = menuItems?.(seller) ?? [];
            return (
              <tr key={seller.id} className="border-t border-line transition-colors hover:bg-field/50">
                <td className={td}>{startIndex + i + 1}</td>
                <td className={td}>{p.businessName ?? "-"}</td>
                <td className={td}>{p.spocName ?? "-"}</td>
                <td className={td}>{seller.email}</td>
                <td className={td}>{p.spocMobileNumber ?? "-"}</td>
                <td className={td}>{[p.city, p.state].filter(Boolean).join(", ") || "-"}</td>
                <td className={td}>
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${status?.className ?? ""}`}>{status?.label ?? seller.accountStatus}</span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button aria-label={`View ${p.businessName}`} onClick={() => onView(seller)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                    {onEdit && (
                      <button aria-label={`Edit ${p.businessName}`} onClick={() => onEdit(seller)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
                    )}
                    {onDelete && (
                      <button
                      aria-label={`Delete ${p.businessName}`}
                      title={canDelete ? "Delete" : "Only sellers who haven't accepted the invitation can be deleted. Suspend instead."}
                      disabled={!canDelete}
                      onClick={() => onDelete(seller)}
                      className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}
                    ><Trash2 size={16} /></button>
                    )}
                    {actions.length > 0 && <RowMenu items={actions} />}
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