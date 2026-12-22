import { FileSpreadsheet, Upload } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import { errorMessage } from "../../../lib/errorMessage";
import { useImportLeads } from "../leads/hooks/useLeads";
import { useBasePath } from "../../auth/hooks/useBasePath";

const MAX_FILE_SIZE_MB = 5;
const ACCEPTED_EXTENSIONS = [".xlsx", ".csv"];

export default function ImportLeadsPage() {
  const LIST = `${useBasePath()}/leads`;
  const navigate = useNavigate();
  const importLeads = useImportLeads();

  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");

  const chooseFile = (event) => {
    const selectedFile = event.target.files?.[0] ?? null;
    event.target.value = "";
    setFileError("");
    importLeads.reset();
    if (!selectedFile) return;

    const extension = selectedFile.name
      .slice(selectedFile.name.lastIndexOf("."))
      .toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      setFile(null);
      setFileError("Choose an Excel (.xlsx) or CSV file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setFile(null);
      setFileError(`The file must be ${MAX_FILE_SIZE_MB} MB or smaller.`);
      return;
    }

    setFile(selectedFile);
  };

  const submit = () => {
    if (!file) return;
    importLeads.mutate(file, {
      onSuccess: (response) =>
        navigate(LIST, {
          state: {
            notice: response?.message ?? "Bulk lead upload completed.",
          },
        }),
    });
  };

  return (
    <div className="space-y-3">
      <PageHeader title="Import Leads" actionLabel="Manage Leads" actionTo={LIST} />

      <section className="rounded-md bg-surface p-6">
        <p className="text-sm text-muted">
          Select an Excel (.xlsx) or CSV file. The file will be uploaded and
          processed by the server.
        </p>

        <div className="mt-6 max-w-xl">
          <label
            htmlFor="leadsFile"
            className="mb-2 block text-sm font-medium text-ink"
          >
            Leads file
          </label>
          <label
            htmlFor="leadsFile"
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border border-line bg-field px-4 py-3 text-sm text-ink"
          >
            <FileSpreadsheet size={20} className="shrink-0 text-[#3fa535]" />
            <span className="truncate">
              {file ? file.name : "Choose an Excel or CSV file"}
            </span>
          </label>
          <input
            id="leadsFile"
            type="file"
            accept=".xlsx,.csv"
            className="sr-only"
            onChange={chooseFile}
          />
          <p className="mt-1 text-xs text-muted">
            .xlsx or .csv, up to {MAX_FILE_SIZE_MB} MB.
          </p>
        </div>

        {fileError && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {fileError}
          </p>
        )}
        {importLeads.isError && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {errorMessage(importLeads.error, "Couldn't import the leads.")}
          </p>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={submit}
            disabled={!file || importLeads.isPending}
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-md bg-[#3fa535] px-5 text-sm text-white hover:bg-[#368f2d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload size={16} />
            {importLeads.isPending ? "Uploading..." : "Import Leads"}
          </button>
        </div>
      </section>
    </div>
  );
}