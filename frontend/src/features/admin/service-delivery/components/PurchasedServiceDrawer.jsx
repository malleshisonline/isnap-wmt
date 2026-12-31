import { Link } from "react-router-dom";
import Drawer from "../../../../components/ui/Drawer";
import { errorMessage } from "../../../../lib/errorMessage";
import { useBasePath } from "../../../auth/hooks/useBasePath";
import { usePermissions } from "../../../auth/hooks/usePermissions";
import { usePurchasedService } from "../hooks/usePurchasedServices";
import { dayLabel, marketplaceLabel, timeLabel } from "../schemas/deliverySchema";
import GenerateTasks from "./GenerateTasks";
import RegularEmployee from "./RegularEmployee";
import TaskLists from "./TaskLists";
import Loading from "../../../../components/ui/Loading";

function Facts({ service }) {
  const { seller, delivery } = service;
  const facts = [
    ["Business", seller.businessName],
    ["Seller", seller.sellerName],
    ["Mobile number", seller.mobileNumber],
    ["Contact person", [seller.spocName, seller.spocMobileNumber].filter(Boolean).join(", ")],
    ["Plan", [service.planName, service.termMonths && `${service.termMonths} months`].filter(Boolean).join(", ")],
    ["Onboarding completed", timeLabel(service.purchasedAt)],
    ["Marketplaces", service.marketplaces.map(marketplaceLabel).join(", ")],
    ...(delivery
      ? [["Start date", dayLabel(delivery.startDate)], ["Tasks generated", `${timeLabel(delivery.generatedAt)} by ${delivery.generatedBy}`]]
      : []),
  ];
  return (
    <dl className="grid gap-4 rounded-lg bg-field p-4 text-sm sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 break-words text-ink">{value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function PurchasedServiceDrawer({ id, onClose }) {
  const { data: service, isPending, error } = usePurchasedService(id);
  const base = useBasePath();
  const canAssign = usePermissions().can("tasks.assign");

  return (
    <Drawer title={service?.serviceName ?? "Purchased service"} onClose={onClose}>
      {isPending && <Loading />}
      {error && !service && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't load this service.")}</p>}
      {service && (
        <div className="space-y-6">
          <Facts service={service} />
          {service.delivery ? (
            <>
              {service.seller.suspended && service.schedules.length > 0 && (
                <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  This seller is suspended, so no repeating tasks are created until the account is active again.
                </p>
              )}
              <TaskLists
                {...service}
                showStatus
                scheduleAction={canAssign ? (schedule) => <RegularEmployee service={service} schedule={schedule} /> : undefined}
              />
              <Link to={`${base}/tasks/add-task?service=${service.id}`} className="inline-flex h-12 items-center rounded-md border border-[#3fa535] px-5 text-sm text-[#268b1a] hover:bg-green-50">
                Add another task
              </Link>
            </>
          ) : (
            <GenerateTasks service={service} />
          )}
        </div>
      )}
    </Drawer>
  );
}
