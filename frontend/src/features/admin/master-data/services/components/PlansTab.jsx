import { Plus } from "lucide-react";
import { useState } from "react";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import {
  formatPaise, planPrice, slabLabel, termLabel,
} from "../../../../seller/onBoarding/schemas/serviceSelectionSchema";
import { serviceErrorMessage, usePlanStatus } from "../hooks/useServices";
import { BASIS_LABELS, BILLING_LABELS } from "../schemas/serviceSchema";
import PlanForm from "./PlanForm";
import { toast } from "../../../../../lib/toast";

function PlanPrices({ plan, segmentNames }) {
  const rows = plan.basis === "GMV_COMMISSION"
    ? plan.commissionSlabs.map((slab, i) => [slab.id, slabLabel(plan.commissionSlabs, i), `${slab.commissionBps / 100}%`])
    : plan.rates.map((rate) => [
        rate.id,
        rate.segmentId ? segmentNames.get(rate.segmentId) ?? "Segment no longer offered" : "Default price",
        formatPaise(rate.unitAmount),
      ]);

  return (
    <dl className="mt-3 divide-y divide-line border-t border-line text-sm">
      {rows.map(([key, label, value]) => (
        <div key={key} className="flex justify-between gap-4 py-2">
          <dt className="text-muted">{label}</dt>
          <dd className="font-medium text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function PlansTab({ service, readOnly }) {
  const { can } = usePermissions();
  const [editing, setEditing] = useState(null); // plan id, "new" or null
  const status = usePlanStatus();
  const segmentNames = new Map(service.marketplaces.map(({ segment }) => [segment.id, segment.name]));
  const canAdd = !readOnly && can("master-data.create");

  const form = (plan) => (
    <PlanForm
      key={plan?.id ?? "new"}
      service={service}
      plan={plan}
      onCancel={() => setEditing(null)}
      onSaved={() => { setEditing(null); toast.success("Pricing plan saved."); }}
    />
  );

  const toggle = (plan) => {
    const next = plan.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    status.mutate({ planId: plan.id, status: next }, {
      onSuccess: () => toast.success(`${plan.name} is now ${next === "ACTIVE" ? "active" : "inactive"}.`),
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Prices exclude GST. Changes affect only new selections; saved orders keep their own prices.
      </p>
      {status.error && <p role="alert" className="text-sm text-red-600">{serviceErrorMessage(status.error)}</p>}
      {service.pricingPlans.length === 0 && editing !== "new" && (
        <p className="rounded-lg border border-line p-6 text-center text-sm text-muted">No pricing plans yet.</p>
      )}

      {service.pricingPlans.map((plan) => editing === plan.id ? form(plan) : (
        <article key={plan.id} className="rounded-lg border border-line p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                {plan.name} <span className="font-normal text-muted">({plan.code})</span>
              </h3>
              <p className="mt-1 text-sm text-ink">{planPrice(plan)}</p>
              <p className="mt-1 text-xs text-muted">
                {[
                  BASIS_LABELS[plan.basis],
                  BILLING_LABELS[plan.billingCycle],
                  plan.termMonths && termLabel(plan.termMonths),
                  plan.depositAmount && `${formatPaise(plan.depositAmount)} refundable deposit`,
                ].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={readOnly || status.isPending}
                onClick={() => toggle(plan)}
                aria-label={`${plan.name} is ${plan.status === "ACTIVE" ? "active" : "inactive"}. Change status`}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium disabled:cursor-default ${plan.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}
              >
                {plan.status === "ACTIVE" ? "Active" : "Inactive"}
              </button>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Edit ${plan.name}`}
                  onClick={() => setEditing(plan.id)}
                  className="cursor-pointer rounded-md border border-line bg-field px-3 py-1 text-sm text-ink"
                >
                  Edit
                </button>
              )}
            </div>
          </div>
          <PlanPrices plan={plan} segmentNames={segmentNames} />
        </article>
      ))}

      {editing === "new" && form()}
      {canAdd && editing === null && (
        <button type="button" onClick={() => setEditing("new")} className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#268b1a]">
          <Plus size={16} /> Add pricing plan
        </button>
      )}
    </div>
  );
}
