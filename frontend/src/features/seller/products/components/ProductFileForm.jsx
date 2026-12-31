import { CloudUpload, FileSpreadsheet, Upload, X } from "lucide-react";
import { useState } from "react";
import FileTarget from "../../../../components/ui/FileTarget";
import { FormField, Input } from "../../../../components/ui/FormField";
import { errorMessage } from "../../../../lib/errorMessage";
import { toast } from "../../../../lib/toast";
import { useSubmitFile } from "../hooks/useProducts";
import { ACCEPT, fileProblem, fileSize, NOTE_MAX } from "../schemas/productSchema";
import { submitButton } from "../schemas/styles";
import SubmitCard from "./SubmitCard";

export default function ProductFileForm() {
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const { mutate, isPending, error, reset } = useSubmitFile();

  const pick = (picked) => {
    reset();
    const found = fileProblem(picked);
    setProblem(found);
    setFile(found ? null : picked);
  };
  const submit = (event) => {
    event.preventDefault();
    if (!file) return setProblem("Choose a file first.");
    mutate({ file, note: note.trim() }, {
      onSuccess: () => {
        toast.success("Product file sent.");
        setFile(null);
        setNote("");
      },
    });
  };
  const message = problem || (error && errorMessage(error, "Couldn't send the file."));

  return (
    <SubmitCard icon={FileSpreadsheet} iconStyle="bg-green-100 text-green-700" title="Product data" description="Your product names, prices and details in one sheet.">
      <form noValidate onSubmit={submit} className="flex flex-1 flex-col gap-4">
        <div className="space-y-2">
          {file ? (
            <div className="flex min-h-28 items-center gap-3 rounded-lg border border-green-500 bg-green-50 px-4 py-3 dark:border-green-700 dark:bg-green-950/40">
              <FileSpreadsheet size={28} aria-hidden="true" className="shrink-0 text-[#268b1a] dark:text-green-400" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium text-ink [overflow-wrap:anywhere]">{file.name}</span>
                <span className="block text-xs text-muted">{fileSize(file.size)} · Not sent yet</span>
              </span>
              <button type="button" disabled={isPending} aria-label={`Remove ${file.name}`} onClick={() => { reset(); setFile(null); }} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded text-muted hover:text-ink">
                <X size={18} />
              </button>
            </div>
          ) : (
            <FileTarget id="product-file" label="Choose a product file" accept={ACCEPT} disabled={isPending} onPick={pick} className="flex min-h-28 items-center justify-center gap-4 rounded-lg border border-dashed border-green-500 bg-green-50 px-4 py-3 text-center dark:border-green-700 dark:bg-green-950/40">
              <CloudUpload size={32} aria-hidden="true" className="shrink-0 text-[#14461a] dark:text-green-400" />
              <span>
                <span className="block text-sm text-ink">Drag and drop your file here or <b className="text-[#268b1a] dark:text-green-400">Browse</b></span>
                <span className="mt-0.5 block text-xs text-muted">CSV or Excel (.xlsx) · Max 10 MB</span>
              </span>
            </FileTarget>
          )}
          {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
        </div>
        <FormField id="file-note" label="Note (optional)">
          <Input id="file-note" maxLength={NOTE_MAX} placeholder="e.g. Summer range, 50 products" value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
        <button type="submit" disabled={isPending} className={submitButton}>
          <Upload size={18} aria-hidden="true" /> {isPending ? "Sending..." : "Send product file"}
        </button>
      </form>
    </SubmitCard>
  );
}
