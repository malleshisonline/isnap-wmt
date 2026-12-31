import PageHeader from "../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../lib/errorMessage";
import BillCard from "../components/BillCard";
import { useBills } from "../hooks/useBills";
import Loading from "../../../../components/ui/Loading";

export default function BillsPage() {
  const { data: bills, isPending, error, refetch } = useBills();

  return (
    <div className="space-y-4">
      <PageHeader title="Monthly Bills" />
      {isPending && <Loading label="Loading your bills..." />}
      {!bills && error && (
        <div role="alert" className="p-4">
          <p className="text-red-600">{errorMessage(error, "Couldn't load your bills.")}</p>
          <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
        </div>
      )}
      {bills?.length === 0 && (
        <p className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          You have no monthly bills. They appear here when you have a monthly plan.
        </p>
      )}
      {bills?.map((bill) => <BillCard key={bill.id} bill={bill} />)}
    </div>
  );
}
