import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import { errorMessage } from "../../../lib/errorMessage";
import { toast } from "../../../lib/toast";
import { usePurchasedService, usePurchasedServices } from "../../admin/service-delivery/hooks/usePurchasedServices";
import { useBasePath } from "../../auth/hooks/useBasePath";
import NewTaskForm from "../components/NewTaskForm";
import Loading from "../../../components/ui/Loading";

const sellerName = ({ seller }) => seller.businessName ?? seller.sellerName;

function ChooseService({ onChoose }) {
  const [search, setSearch] = useState("");
  const { data, isPending, error } = usePurchasedServices({ search, state: "GENERATED", page: 1, limit: 10 });
  const services = data?.services ?? [];

  return (
    <section>
      <h2 className="text-base font-semibold text-ink">Which service is the task for?</h2>
      <p className="mt-1 text-sm text-muted">Only services whose tasks were already generated are listed.</p>
      <input
        type="search"
        aria-label="Search services"
        placeholder="Search by seller or service"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mt-4 h-12 w-full max-w-lg rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]"
      />
      {isPending && <Loading />}
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{errorMessage(error, "Couldn't load services.")}</p>}
      {!isPending && !error && services.length === 0 && (
        <p className="mt-4 text-sm text-muted">{search ? "Nothing matches your search." : "No service has generated tasks yet. Generate them from Purchased Services first."}</p>
      )}
      {services.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {services.map((service) => (
            <li key={service.id}>
              <button type="button" onClick={() => onChoose(service.id)} className="w-full cursor-pointer px-4 py-3 text-left text-sm hover:bg-field">
                <span className="font-medium text-ink">{sellerName(service)}</span>
                <span className="mt-1 block text-xs text-muted">{service.serviceName} · {service.departmentName}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(data?.pagination?.totalPages ?? 1) > 1 && <p className="mt-3 text-sm text-muted">There are more. Search to find the one you need.</p>}
    </section>
  );
}

function TaskForService({ id, onChange, onSaved }) {
  const { data: service, isPending, error } = usePurchasedService(id);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-field p-4 text-sm">
        <p className="text-ink">
          {isPending ? "Loading..." : service ? `${sellerName(service)} · ${service.serviceName}` : errorMessage(error, "Couldn't load this service.")}
        </p>
        <button type="button" onClick={onChange} className="h-11 cursor-pointer rounded-md border border-line bg-surface px-4 text-ink">Choose another service</button>
      </div>
      {service && !service.delivery && <p role="alert" className="text-sm text-red-600">Generate this service&apos;s tasks first. Then you can add more by hand.</p>}
      {service?.delivery && <NewTaskForm service={service} onSaved={onSaved} />}
    </section>
  );
}

export default function AddTaskPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const base = useBasePath();
  const serviceId = params.get("service");

  const saved = (task) => {
    toast.success(`${task.title} added. You can assign it now.`);
    navigate(`${base}/tasks/all-tasks`);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Add Task" />
      <div className="rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-6">
        {serviceId
          ? <TaskForService key={serviceId} id={serviceId} onChange={() => setParams({})} onSaved={saved} />
          : <ChooseService onChoose={(service) => setParams({ service })} />}
      </div>
    </div>
  );
}
