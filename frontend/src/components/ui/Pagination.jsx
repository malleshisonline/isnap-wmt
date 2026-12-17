import { ChevronLeft, ChevronRight } from "lucide-react";

const btn = "grid size-10 place-items-center rounded-md border border-gray-200 text-sm disabled:opacity-40";

export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;

  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);

  return (
    <nav aria-label="Pagination" className="flex justify-end gap-2 p-4">
      <button className={btn} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft size={18} />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          aria-current={p === page ? "page" : undefined}
          className={`${btn} ${p === page ? "border-[#3fa535] bg-[#3fa535] text-white" : ""}`}
        >
          {p}
        </button>
      ))}
      <button className={btn} disabled={page === totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}