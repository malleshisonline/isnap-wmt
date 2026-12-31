import { useState } from "react";
import Drawer from "../../../../../components/ui/Drawer";
import { serviceErrorMessage, useService, useServiceStatus, useUpdateService } from "../hooks/useServices";
import { serviceToFormValues, serviceToPayload } from "../schemas/serviceSchema";
import MarketplacesTab from "./MarketplacesTab";
import PlansTab from "./PlansTab";
import ServiceForm from "./ServiceForm";
import { toast } from "../../../../../lib/toast";
import Loading from "../../../../../components/ui/Loading";

const TABS = [
  { key: "details", label: "Details" },
  { key: "marketplaces", label: "Marketplaces" },
  { key: "plans", label: "Pricing plans" },
];

// Tells the admin what is left before the service can be sold
function Readiness({ service, readOnly }) {
  const { mutate, isPending, error } = useServiceStatus();
  const live = service.status === "ACTIVE";
  const ready = service.missing.length === 0;

  return (
    <section className="mb-5 rounded-lg border border-line bg-field p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold text-ink">
          {live ? "This service is live" : ready ? "Ready to go live" : "Before this service can go live"}
        </p>
        {!readOnly && !live && ready && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => mutate({ id: service.id, status: "ACTIVE" }, { onSuccess: () => toast.success(`${service.name} is now live.`) })}
            className="h-10 cursor-pointer rounded-md bg-[#2fb81b] px-5 text-sm text-white disabled:opacity-60"
          >
            {isPending ? "Saving..." : "Go live"}
          </button>
        )}
      </div>
      {!ready && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          {service.missing.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-red-600">{serviceErrorMessage(error)}</p>}
    </section>
  );
}

function ServiceTabs({ service, readOnly, initialTab }) {
  const [tab, setTab] = useState(initialTab);
  const { mutate, isPending, error } = useUpdateService();

  return (
    <>
      <Readiness service={service} readOnly={readOnly} />

      <div role="tablist" aria-label="Service sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            id={`tab-${key}`}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            onClick={() => setTab(key)}
            className={`cursor-pointer whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium ${tab === key ? "border-[#3fa535] text-[#268b1a]" : "border-transparent text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* All tabs stay mounted, so switching never loses unsaved changes */}
      <div role="tabpanel" id="panel-details" aria-labelledby="tab-details" hidden={tab !== "details"}>
        <ServiceForm
          defaultValues={serviceToFormValues(service)}
          currentGroup={service.group}
          currentDepartment={service.department}
          readOnly={readOnly}
          isSubmitting={isPending}
          submitLabel="Save details"
          serverError={error && serviceErrorMessage(error)}
          onSubmit={(values) =>
            mutate({ id: service.id, payload: serviceToPayload(values) }, { onSuccess: () => toast.success("Service details saved.") })
          }
        />
      </div>
      <div role="tabpanel" id="panel-marketplaces" aria-labelledby="tab-marketplaces" hidden={tab !== "marketplaces"}>
        <MarketplacesTab service={service} readOnly={readOnly} />
      </div>
      <div role="tabpanel" id="panel-plans" aria-labelledby="tab-plans" hidden={tab !== "plans"}>
        <PlansTab service={service} readOnly={readOnly} />
      </div>
    </>
  );
}

export default function EditServiceDrawer({ serviceId, readOnly, initialTab = "details", onClose }) {
  const { data: service, isPending, error } = useService(serviceId);

  return (
    <Drawer title={service?.name ?? "Service"} onClose={onClose}>
      {isPending && <Loading />}
      {error && !service && (
        <p role="alert" className="text-sm text-red-600">{serviceErrorMessage(error, "Couldn't load the service.")}</p>
      )}
      {service && <ServiceTabs service={service} readOnly={readOnly} initialTab={initialTab} />}
    </Drawer>
  );
}
