import { Download } from "lucide-react";
import { useDownloadAgreement } from "../hooks/useAgreement";

export default function PaymentPage() {
  const download = useDownloadAgreement();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-5">
        <p role="status" className="font-semibold text-ink">Your agreement is signed.</p>
        <button type="button" onClick={() => download.mutate()} disabled={download.isPending} className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60">
          <Download size={16} /> {download.isPending ? "Downloading..." : "Download signed agreement"}
        </button>
        {download.error && <p role="alert" className="w-full text-sm text-red-600">Couldn&apos;t download the PDF. Try again.</p>}
      </div>
      <p className="text-ink">Payment (coming next)</p>
    </div>
  );
}
