import { Eye, SquarePen } from "lucide-react";
import { useState } from "react";
import PageHeader from "../../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../../lib/errorMessage";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import TemplateDrawer from "../components/TemplateDrawer";
import { useTaskTemplates } from "../hooks/useTaskTemplates";

const HEADINGS = ["Service", "Department", "One-time tasks", "Recurring tasks", "Template", "Action"];
const cell = "px-4 py-4 text-center text-sm text-muted";

export default function ManageTaskTemplatesPage() {
  const { can } = usePermissions();
  const canEdit = can("task-templates.edit");
  const [serviceId, setServiceId] = useState(null);
  const { data: services = [], isPending, error } = useTaskTemplates();

  return (
    <div className="space-y-5">
      <PageHeader title="Task Templates" />
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">{errorMessage(error, "Couldn't load task templates.")}</p>
      )}

      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-thead">
              <tr>{HEADINGS.map((h) => <th key={h} scope="col" className="px-4 py-4 text-center text-xs font-semibold text-ink">{h}</th>)}</tr>
            </thead>
            <tbody>
              {isPending && <tr><td colSpan={HEADINGS.length} className="p-10 text-center text-muted">Loading...</td></tr>}
              {!isPending && !error && services.length === 0 && (
                <tr><td colSpan={HEADINGS.length} className="p-10 text-center text-muted">
                  No services belong to your department yet. An Admin sets the department in Master Data, Services.
                </td></tr>
              )}
              {services.map((service) => {
                const ready = service.fixedTasks + service.recurringTasks > 0;
                return (
                  <tr key={service.id} className="border-t border-line">
                    <td className={cell}>
                      {service.name}
                      {service.status !== "ACTIVE" && <span className="mt-1 block text-xs">Service inactive</span>}
                    </td>
                    <td className={cell}>{service.department.name}</td>
                    <td className={cell}>{service.fixedTasks}</td>
                    <td className={cell}>{service.recurringTasks}</td>
                    <td className={cell}>
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${ready ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"}`}>
                        {ready ? "Ready" : "No tasks yet"}
                      </span>
                    </td>
                    <td className={cell}>
                      <button
                        type="button"
                        aria-label={`${canEdit ? "Edit" : "View"} task template for ${service.name}`}
                        onClick={() => setServiceId(service.id)}
                        className={`cursor-pointer rounded-lg p-2 ${canEdit ? "bg-orange-50 text-orange-500" : "bg-field text-ink"}`}
                      >
                        {canEdit ? <SquarePen size={16} /> : <Eye size={16} />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {serviceId && <TemplateDrawer key={serviceId} serviceId={serviceId} canEdit={canEdit} onClose={() => setServiceId(null)} />}
    </div>
  );
}
