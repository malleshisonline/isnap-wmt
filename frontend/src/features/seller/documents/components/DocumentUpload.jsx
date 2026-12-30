import { CloudUpload, FileCheck, FileClock, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import { ACCEPT, fileProblem } from "../schemas/documentCards";
import { uploadedOn } from "../schemas/documentSchema";

// The file input is hidden inside the label, so the whole area can be clicked and used by keyboard.
function FileTarget({ id, label, disabled, onPick, className, children }) {
  const [dragging, setDragging] = useState(false);

  const drop = (event) => {
    event.preventDefault(); // otherwise the browser opens the file
    setDragging(false);
    if (!disabled && event.dataTransfer.files[0]) onPick(event.dataTransfer.files[0]);
  };
  const change = (event) => {
    const [file] = event.target.files;
    event.target.value = ""; // lets the same file be chosen again
    if (file) onPick(file);
  };

  return (
    <label
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      // relative: keeps the hidden input inside the label, otherwise it stretches the whole page
      className={`relative cursor-pointer focus-within:ring-2 focus-within:ring-[#3fa535] ${dragging ? "ring-2 ring-[#3fa535]" : ""} ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {children}
      <input id={id} type="file" accept={ACCEPT} aria-label={label} disabled={disabled} onChange={change} className="sr-only" />
    </label>
  );
}

const chip = "flex min-w-0 items-center gap-2 rounded-md px-3 py-2 text-sm";

/** item: the saved document. file: chosen but not saved yet. */
export default function DocumentUpload({ item, file, error, disabled, onChange }) {
  const [problem, setProblem] = useState("");
  const pick = (picked) => {
    const found = fileProblem(picked);
    setProblem(found);
    if (!found) onChange(picked);
  };
  const message = problem || error;
  const target = { id: `${item.type}-file`, disabled, onPick: pick };

  return (
    <div className="min-w-0 space-y-2">
      {item.uploadedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`${chip} bg-green-50 text-ink dark:bg-green-950/50`}>
            <FileCheck size={16} className="shrink-0 text-[#268b1a] dark:text-green-400" aria-hidden="true" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {item.proofKind && `${item.proofKind}: `}{item.fileName} · Uploaded on {uploadedOn(item.uploadedAt)}
            </span>
          </p>
          {!file && (
            <FileTarget {...target} label={`Replace ${item.label}`} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-[#14461a] px-5 text-sm font-semibold text-white hover:bg-[#103b16]">
              <RefreshCw size={16} aria-hidden="true" /> Replace file
            </FileTarget>
          )}
        </div>
      )}

      {!item.uploadedAt && !file && (
        <FileTarget {...target} label={`Choose a file: ${item.label}`} className="flex min-h-20 items-center justify-center gap-4 rounded-lg border border-dashed border-green-500 bg-green-50 px-4 py-3 text-center dark:border-green-700 dark:bg-green-950/40">
          <CloudUpload size={32} className="shrink-0 text-[#14461a] dark:text-green-400" aria-hidden="true" />
          <span>
            <span className="block text-sm text-ink">Drag and drop your file here or <b className="text-[#268b1a] dark:text-green-400">Browse</b></span>
            <span className="mt-0.5 block text-xs text-muted">JPG, PNG or PDF · Max 5 MB</span>
          </span>
        </FileTarget>
      )}

      {file && (
        <div className={`${chip} justify-between border border-amber-400 text-ink`}>
          <span className="flex min-w-0 items-center gap-2">
            <FileClock size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{file.name} · <b>Not saved yet</b></span>
          </span>
          <button type="button" disabled={disabled} aria-label={`Remove ${file.name}`} onClick={() => { setProblem(""); onChange(null); }} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded text-muted hover:text-ink">
            <X size={16} />
          </button>
        </div>
      )}

      {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
    </div>
  );
}
