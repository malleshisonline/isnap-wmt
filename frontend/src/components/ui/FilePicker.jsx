import { Upload } from "lucide-react";
import { useState } from "react";

const allowed = (file, accept) =>
  accept.split(",").some((t) => (t.endsWith("/*") ? file.type.startsWith(t.slice(0, -1)) : file.type === t));

export default function FilePicker({ id, label, accept, maxMb, file, onChange, currentUrl }) {
  const [error, setError] = useState("");

  const pick = (picked) => {
    setError("");
    if (!picked) return onChange(null);
    if (!allowed(picked, accept)) return setError("This file type isn't allowed.");
    if (picked.size > maxMb * 1024 * 1024) return setError(`The file must be ${maxMb} MB or smaller.`);
    onChange(picked);
  };

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm text-ink">{label}</label>
      <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-field px-4 text-sm text-muted">
        <Upload size={16} />
        <span className="truncate">{file ? file.name : currentUrl ? "Replace file" : "Choose file"}</span>
        <input id={id} type="file" accept={accept} className="sr-only" onChange={(e) => pick(e.target.files[0])} />
      </label>
      <p className="mt-1 text-xs text-muted">Up to {maxMb} MB.{currentUrl && !file ? " A file is already uploaded." : ""}</p>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}