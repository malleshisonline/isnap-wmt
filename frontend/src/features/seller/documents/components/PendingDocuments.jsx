import { Link } from "react-router-dom";
import { useDocuments } from "../hooks/useDocuments";

// Dashboard reminder. Shows nothing when no document is missing.
export default function PendingDocuments() {
  const { data } = useDocuments();
  if (!data?.required || data.allComplete) return null;

  return (
    <section aria-label="Business documents reminder" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400 bg-surface p-4 text-sm text-ink">
      <p><b>Upload your business documents</b> so we can launch your business. {data.completed} of {data.total} done.</p>
      <Link to="/seller/documents" className="inline-flex h-11 items-center rounded-md bg-[#14461a] px-5 font-semibold text-white hover:bg-[#103b16]">
        Upload documents
      </Link>
    </section>
  );
}
