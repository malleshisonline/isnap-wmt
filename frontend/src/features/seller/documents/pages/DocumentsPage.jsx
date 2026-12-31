import { FileText } from "lucide-react";
import { errorMessage } from "../../../../lib/errorMessage";
import DocumentsForm from "../components/DocumentsForm";
import DocumentsProgress from "../components/DocumentsProgress";
import { useDocuments } from "../hooks/useDocuments";
import Loading from "../../../../components/ui/Loading";

export default function DocumentsPage() {
  const { data, isPending, error, refetch } = useDocuments();

  return (
    // @container: the cards follow the width of this page, which changes with the sidebar
    <div className="@container space-y-3">
      <header className="flex items-center gap-4 py-1">
        <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-green-200 text-[#14461a] dark:bg-green-950 dark:text-green-300">
          <FileText size={30} aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-ink">Business Documents</h1>
          <p className="text-sm text-muted">Upload the documents we need to launch your business.</p>
        </div>
      </header>

      {isPending && <Loading label="Loading your documents..." />}
      {!data && error && (
        <div role="alert" className="p-4">
          <p className="text-red-600">{errorMessage(error, "Couldn't load your documents.")}</p>
          <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
        </div>
      )}
      {data && !data.required && (
        <p className="rounded-xl border border-line bg-surface p-6 text-sm text-ink">No documents are needed for the services you chose.</p>
      )}
      {data?.required && (
        <>
          <DocumentsProgress completed={data.completed} total={data.total} details={data.details} />
          <DocumentsForm data={data} />
        </>
      )}
    </div>
  );
}
