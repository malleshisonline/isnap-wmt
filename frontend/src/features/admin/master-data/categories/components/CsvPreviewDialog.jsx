import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { fileUrl } from "../../../teams/employees/api/uploadApi";
import Loading from "../../../../../components/ui/Loading";

const PREVIEW_ROW_LIMIT = 100;

const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < source.length; i += 1) {
    const character = source[i];

    if (character === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (character === "\r" && source[i + 1] === "\n") i += 1;
    } else {
      cell += character;
    }
  }

  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  if (cell || row.length || rows.length === 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((values) => values.some((value) => value.trim() !== ""));
};

export default function CsvPreviewDialog({ category, onClose }) {
  const [preview, setPreview] = useState({ status: "loading", rows: [], error: "" });

  useEffect(() => {
    const controller = new AbortController();

    const loadPreview = async () => {
      try {
        const response = await fetch(fileUrl(category.csvUrl), { signal: controller.signal });
        if (!response.ok) throw new Error(`The file server returned ${response.status}.`);
        const rows = parseCsv(await response.text());
        setPreview({ status: "loaded", rows, error: "" });
      } catch (error) {
        if (error.name !== "AbortError") {
          setPreview({
            status: "error",
            rows: [],
            error: error.message || "The CSV preview could not be loaded.",
          });
        }
      }
    };

    loadPreview();
    return () => controller.abort();
  }, [category.csvUrl]);

  const headers = preview.rows[0] ?? [];
  const columns = Math.max(headers.length, ...preview.rows.map((row) => row.length), 0);
  const dataRows = preview.rows.slice(1);
  const visibleRows = dataRows.slice(0, PREVIEW_ROW_LIMIT);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${category.name} CSV preview`}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-lg bg-surface shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold text-ink">{category.name} CSV Preview</h2>
          <button
            type="button"
            aria-label="Close CSV preview"
            onClick={onClose}
            className="grid size-9 cursor-pointer place-items-center rounded-md bg-field text-ink"
          >
            <X size={18} />
          </button>
        </header>

        <div className="overflow-auto p-5">
          {preview.status === "loading" && (
            <Loading label="Loading CSV preview..." />
          )}
          {preview.status === "error" && (
            <p role="alert" className="text-sm text-red-600">
              Could not load the CSV preview: {preview.error}
            </p>
          )}
          {preview.status === "loaded" && preview.rows.length === 0 && (
            <p className="text-sm text-muted">This CSV has no rows to preview.</p>
          )}
          {preview.status === "loaded" && preview.rows.length > 0 && (
            <>
              <p className="mb-3 text-sm text-muted">
                Showing {visibleRows.length} of {dataRows.length} data rows.
              </p>
              <table className="w-full min-w-max border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-thead text-ink">
                  <tr>
                    {Array.from({ length: columns }, (_, index) => (
                      <th key={index} className="border border-line px-3 py-2 font-semibold">
                        {headers[index] || `Column ${index + 1}`}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="even:bg-thead/70">
                      {Array.from({ length: columns }, (_, columnIndex) => (
                        <td key={columnIndex} className="border border-line px-3 py-2 text-ink">
                          {row[columnIndex] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
