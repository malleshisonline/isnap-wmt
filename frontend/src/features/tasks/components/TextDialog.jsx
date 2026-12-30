import { useState } from "react";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { FormField, Textarea } from "../../../components/ui/FormField";

// A confirmation with a text, such as the reason for rejecting a task
export default function TextDialog({ label, required = false, maxLength = 500, onSubmit, error, ...dialog }) {
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(false);

  const confirm = () => {
    if (required && !text.trim()) return setMissing(true);
    onSubmit(text.trim());
  };

  return (
    <ConfirmDialog {...dialog} error={missing && !text.trim() ? `${label}: this is required.` : error} onConfirm={confirm}>
      <FormField id="task-text" label={label} required={required} className="mt-4">
        <Textarea id="task-text" maxLength={maxLength} value={text} onChange={(e) => setText(e.target.value)} />
      </FormField>
    </ConfirmDialog>
  );
}
