import { FileSpreadsheet, Upload } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import { errorMessage } from "../../../lib/errorMessage";
import { useImportLeads } from "../leads/hooks/useLeads";
import { useBasePath } from "../../auth/hooks/useBasePath";
import { toast } from "../../../lib/toast";

const MAX_FILE_SIZE_MB = 5;
const ACCEPTED_EXTENSIONS = [".xlsx", ".csv"];

export default function ImportLeadsPage() {
  const LIST = `${useBasePath()}/leads`;
  const navigate = useNavigate();
  const importLeads = useImportLeads();

  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const importErrorData = importLeads.error?.response?.data?.data;
  const failedRows = Array.isArray(importErrorData?.failures)
    ? importErrorData.failures
    : [];
  const existingEmails = Array.isArray(importErrorData?.existingEmails)
    ? importErrorData.existingEmails
    : [];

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
    if (!file) {
      setFileError("Choose an Excel or CSV file first.");
      return;
    }
    importLeads.mutate(file, {
      onSuccess: (response) => {
        const count = response?.data?.createdCount ?? 0;
        toast.success(`${count} ${count === 1 ? "lead" : "leads"} imported to New.`);
        navigate(LIST);
      },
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
          <div
            role="alert"
            className="mt-4 space-y-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          >
            <p className="font-semibold">
              {errorMessage(importLeads.error, "Couldn't import the leads.")}
            </p>
            {importErrorData?.failedCount != null && (
              <p>{importErrorData.failedCount} row(s) could not be imported.</p>
            )}

            {failedRows.length > 0 && (
              <ul className="max-h-60 list-inside list-disc overflow-y-auto">
                {failedRows.map(({ rowNumber, errors }) => (
                  <li key={rowNumber}>
                    Row {rowNumber}: {errors.map(({ field, message }) => (field ? `${field}: ${message}` : message)).join("; ")}
                  </li>
                ))}
              </ul>
            )}

            {existingEmails.length > 0 && (
              <div>
                <h2 className="font-semibold">Emails already exist</h2>
                <ul className="mt-1 list-inside list-disc">
                  {existingEmails.map((email, index) => (
                    <li key={`${email}-${index}`}>{email}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={submit}
            disabled={importLeads.isPending}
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