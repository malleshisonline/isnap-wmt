import { errorMessage } from "../../../../lib/errorMessage";
import ProgressSummary from "../components/ProgressSummary";
import ServiceCard from "../components/ServiceCard";
import { useServices } from "../hooks/useSellerTasks";
import Loading from "../../../../components/ui/Loading";

export default function SellerTasksPage() {
  const { data, isPending, error, refetch } = useServices();
  const services = data?.services;
  const firstWithTasks = services?.find((service) => service.total > 0)?.id;

  return (
    <div className="space-y-2">
      <header>
        <h1 className="text-xl font-bold leading-6 text-ink">Task Progress</h1>
        <p className="text-sm leading-5 text-muted">Track the progress of your selected services and marketplace launches.</p>
      </header>
      {isPending && <Loading label="Loading your services..." />}
      {!services && error && (
        <div role="alert" className="p-4">
          <p className="text-red-600">{errorMessage(error, "Couldn't load your services.")}</p>
          <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
        </div>
      )}
      {services?.length === 0 && (
        <p className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">You have no services yet.</p>
      )}
      {services?.length > 0 && <ProgressSummary serviceCount={services.length} overall={data.overall} />}
      {services?.map((service) => <ServiceCard key={service.id} service={service} defaultOpen={service.id === firstWithTasks} />)}
    </div>
  );
}
