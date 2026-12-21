import { FileText, Upload } from "lucide-react";
import { useState } from "react";

const allowed = (file, accept) =>
  accept.split(",").some((t) => (t.endsWith("/*") ? file.type.startsWith(t.slice(0, -1)) : file.type === t));

/**
 * currentUrl:  link to the file that is already saved (edit mode)
 * currentKind: "image" shows a thumbnail, "document" shows a "View current file" link
 */
export default function FilePicker({
  id,
  label,
  accept,
  maxMb,
  file,
  onChange,
  currentUrl,
  currentKind = "document",
}) {
  const [error, setError] = useState("");

  const pick = (picked) => {
    setError("");
    if (!picked) return onChange(null);
    if (!allowed(picked, accept)) return setError("This file type isn't allowed.");
    if (picked.size > maxMb * 1024 * 1024) return setError(`The file must be ${maxMb} MB or smaller.`);
    onChange(picked);
  };

  const handleInput = (e) => {
    const picked = e.target.files[0];
    e.target.value = ""; // lets the same file be chosen again after an error or a removal
    pick(picked);
  };

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm text-ink">{label}</label>
      <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-field px-4 text-sm text-muted">
        <Upload size={16} />
        <span className="truncate">{file ? file.name : currentUrl ? "Replace file" : "Choose file"}</span>
        <input id={id} type="file" accept={accept} className="sr-only" onChange={handleInput} />
      </label>

      <p className="mt-1 text-xs text-muted">
        Up to {maxMb} MB.{currentUrl && !file ? " A file is already uploaded." : ""}
      </p>

      {/* The file that is already saved */}
      {currentUrl && !file && (
        <div className="mt-2">
          {currentKind === "image" ? (
            <img
              src={currentUrl}
              alt={`Current ${label}`}
              className="size-16 rounded-md border border-line object-cover"
            />
          ) : (
            <a
              href={currentUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-ink underline"
            >
              <FileText size={14} /> View current file
            </a>
          )}
        </div>
      )}

      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}