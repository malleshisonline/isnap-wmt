import { useState } from "react";

// The file input is hidden inside the label, so the whole area can be clicked and used by keyboard.
export default function FileTarget({ id, label, accept, disabled, onPick, className, children }) {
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
      <input id={id} type="file" accept={accept} aria-label={label} disabled={disabled} onChange={change} className="sr-only" />
    </label>
  );
}
