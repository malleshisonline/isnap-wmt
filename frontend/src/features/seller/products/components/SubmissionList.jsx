import { Download, ExternalLink, FileSpreadsheet, Images } from "lucide-react";
import { fileSize, sentOn } from "../schemas/productSchema";

const button =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium text-ink disabled:cursor-wait disabled:opacity-60";

/**
 * Used on the seller's page and in the employee's task.
 * canOpen: show Download and Open. renderExtra: more buttons for a row.
 */
export default function SubmissionList({ items, canOpen, pending, onDownload, renderExtra }) {
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {items.map((item) => {
        const isFile = item.type === "FILE";
        const Icon = isFile ? FileSpreadsheet : Images;
        const title = isFile ? item.fileName : "Product images on Google Drive";
        return (
          <li key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className={`grid size-11 shrink-0 place-items-center rounded-lg ${isFile ? "bg-green-100 text-green-700" : "bg-blue-50 text-blue-700"}`}>
                <Icon size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink [overflow-wrap:anywhere]">{title}</p>
                <p className="mt-0.5 text-xs text-muted">{[isFile && fileSize(item.bytes), `Sent on ${sentOn(item.createdAt)}`].filter(Boolean).join(" · ")}</p>
                {item.note && <p className="mt-1 whitespace-pre-wrap text-sm text-ink [overflow-wrap:anywhere]">{item.note}</p>}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {canOpen && isFile && (
                <button type="button" aria-label={`Download ${title}`} disabled={pending} onClick={() => onDownload(item.id)} className={button}>
                  <Download size={16} aria-hidden="true" /> Download
                </button>
              )}
              {canOpen && !isFile && item.url && (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className={button}>
                  <ExternalLink size={16} aria-hidden="true" /> Open link
                </a>
              )}
              {renderExtra?.(item, title)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
