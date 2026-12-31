import { useState } from "react";
import PageHeader from "../../../../components/ui/PageHeader";
import Pagination from "../../../../components/ui/Pagination";
import { errorMessage } from "../../../../lib/errorMessage";
import PurchasedServiceDrawer from "../components/PurchasedServiceDrawer";
import { usePurchasedServices } from "../hooks/usePurchasedServices";
import { marketplaceLabel, timeLabel } from "../schemas/deliverySchema";
import Loading from "../../../../components/ui/Loading";

const LIMIT = 10;
const HEADINGS = ["Seller", "Service", "Department", "Marketplaces", "Onboarded on", "Tasks", "Action"];
const control = "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]";
const cell = "px-4 py-4 text-center text-sm text-muted";

const taskState = ({ seller, delivery, progress, templateReady }) => {
  if (delivery) return { label: `${progress.completed} of ${progress.total} completed`, className: "bg-green-50 text-green-700" };
  if (seller.suspended) return { label: "Seller suspended", className: "bg-red-50 text-red-700" };
  if (!templateReady) return { label: "Template has no tasks", className: "bg-red-50 text-red-700" };
  return { label: "Not generated", className: "bg-amber-50 text-amber-800" };
};

export default function PurchasedServicesPage() {
  const [filters, setFilters] = useState({ search: "", state: "", page: 1 });
  const [openId, setOpenId] = useState(null);
  const { data, isPending, error } = usePurchasedServices({ ...filters, limit: LIMIT });
  const services = data?.services ?? [];

  return (
    <div className="space-y-5">
      <PageHeader title="Purchased Services" />

      <div className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm">
        <input
          type="search"
          aria-label="Search purchased services"
          placeholder="Search by seller or service"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
          className={`${control} w-full max-w-lg flex-1`}
        />
        <select
          aria-label="Filter by tasks"
          value={filters.state}
          onChange={(e) => setFilters({ ...filters, state: e.target.value, page: 1 })}
          className={`${control} w-full cursor-pointer sm:w-52`}
        >
          <option value="">All</option>
          <option value="WAITING">Tasks not generated</option>
          <option value="GENERATED">Tasks generated</option>
        </select>
      </div>

      {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">{errorMessage(error, "Couldn't load purchased services.")}</p>}

      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px]">
            <thead className="bg-thead">
              <tr>{HEADINGS.map((h) => <th key={h} scope="col" className="px-4 py-4 text-center text-xs font-semibold text-ink">{h}</th>)}</tr>
            </thead>
            <tbody>
              {isPending && <tr><td colSpan={HEADINGS.length} className="p-10 text-center text-muted"><Loading /></td></tr>}
              {!isPending && !error && services.length === 0 && (
                <tr><td colSpan={HEADINGS.length} className="p-10 text-center text-muted">
                  {filters.search || filters.state
                    ? "Nothing matches these filters."
                    : "Nothing here yet. A service appears once the seller has finished onboarding."}
                </td></tr>
              )}
              {services.map((service) => {
                const state = taskState(service);
                const name = service.seller.businessName ?? service.seller.sellerName;
                return (
                  <tr key={service.id} className="border-t border-line">
                    <td className={cell}><span className="font-medium text-ink">{name}</span></td>
                    <td className={cell}>{service.serviceName}</td>
                    <td className={cell}>{service.departmentName}</td>
                    <td className={cell}>{service.marketplaces.map(marketplaceLabel).join(", ") || "-"}</td>
                    <td className={cell}>{timeLabel(service.purchasedAt)}</td>
                    <td className={cell}><span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${state.className}`}>{state.label}</span></td>
                    <td className={cell}>
                      <button
                        type="button"
                        aria-label={`Open ${service.serviceName} for ${name}`}
                        onClick={() => setOpenId(service.id)}
                        className="cursor-pointer whitespace-nowrap rounded-md border border-line bg-field px-3 py-2 text-sm text-ink"
                      >
                        {service.delivery ? "View tasks" : "Preview tasks"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={filters.page} totalPages={data?.pagination?.totalPages ?? 1} onChange={(page) => setFilters({ ...filters, page })} />
      </section>

      {openId && <PurchasedServiceDrawer key={openId} id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
