import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { FormField, Input, Select } from "../../../../../components/ui/FormField";
import { serviceErrorMessage, useSavePlan } from "../hooks/useServices";
import {
  BASIS_LABELS, BILLING_LABELS, emptySlab, planSchema, planToFormValues, planToPayload,
} from "../schemas/serviceSchema";
import { toastFormErrors } from "../../../../../lib/toast";

const heading = "text-sm font-semibold text-ink";

const optionsOf = (labels, keys) =>
  keys.map((key) => <option key={key} value={key}>{labels[key]}</option>);

export default function PlanForm({ service, plan, onCancel, onSaved }) {
  const { mutate, isPending, error } = useSavePlan();
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(planSchema),
    defaultValues: planToFormValues(service, plan),
  });
  const slabs = useFieldArray({ control, name: "slabs" });
  const [basis, billingCycle, rates] = useWatch({ control, name: ["basis", "billingCycle", "rates"] });

  const locked = Boolean(plan?.inUse);
  const commission = basis === "GMV_COMMISSION";
  // A locked or impossible choice is simply not offered
  const bases = locked
    ? [plan.basis]
    : Object.keys(BASIS_LABELS).filter((key) =>
        service.needsMarketplaces || ["FLAT", "GMV_COMMISSION"].includes(key) || key === plan?.basis);
  const cycles = locked ? [plan.billingCycle] : commission ? ["MONTHLY"] : ["ONE_TIME", "MONTHLY"];

  const submit = (values) =>
    mutate(
      { serviceId: service.id, planId: plan?.id, payload: planToPayload(values) },
      { onSuccess: onSaved },
    );

  return (
    <form noValidate onSubmit={handleSubmit(submit, toastFormErrors)} className="space-y-5 rounded-lg border border-[#3fa535] p-4">
      <h3 className={heading}>{plan ? `Edit ${plan.name}` : "New pricing plan"}</h3>
      {locked && (
        <p className="rounded-md bg-field px-4 py-3 text-sm text-muted">
          This plan is used in an order, so its pricing type and billing are locked. To change them, create a new plan.
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <FormField id="plan-name" label="Plan name" required error={errors.name}>
          <Input id="plan-name" placeholder="e.g. Subscription Model" {...register("name")} />
        </FormField>
        <FormField id="plan-code" label="Plan code" required error={errors.code}>
          <Input id="plan-code" placeholder="e.g. SUBSCRIPTION" {...register("code")} />
        </FormField>
        <FormField id="plan-basis" label="Pricing type" required error={errors.basis}>
          <Select
            id="plan-basis"
            {...register("basis", {
              // Commission is worked out from monthly sales, so it is always billed monthly
              onChange: (e) => e.target.value === "GMV_COMMISSION" && setValue("billingCycle", "MONTHLY"),
            })}
          >
            {optionsOf(BASIS_LABELS, bases)}
          </Select>
        </FormField>
        <FormField id="plan-billing" label="Billing" required error={errors.billingCycle}>
          <Select id="plan-billing" {...register("billingCycle")}>{optionsOf(BILLING_LABELS, cycles)}</Select>
        </FormField>
        {billingCycle === "MONTHLY" && (
          <FormField id="plan-term" label="Term (months)" required error={errors.termMonths}>
            <Input id="plan-term" inputMode="numeric" placeholder="e.g. 12" {...register("termMonths")} />
          </FormField>
        )}
        <FormField id="plan-deposit" label="Refundable deposit (₹)" error={errors.deposit}>
          <Input id="plan-deposit" inputMode="decimal" placeholder="Leave blank for none" {...register("deposit")} />
        </FormField>
        <FormField id="plan-sort" label="Sort order" error={errors.sortOrder}>
          <Input id="plan-sort" inputMode="numeric" {...register("sortOrder")} />
        </FormField>
        <FormField id="plan-description" label="Description" error={errors.description} className="md:col-span-full">
          <Input id="plan-description" {...register("description")} />
        </FormField>
      </div>

      {!commission && (
        <section className="space-y-3">
          <h4 className={heading}>{basis === "FLAT" ? "Price" : "Price per segment"}</h4>
          {basis !== "FLAT" && (
            <p className="text-sm text-muted">The default price is used for every segment left blank.</p>
          )}
          {rates.map((rate, i) => (basis !== "FLAT" || rate.segmentId === null) && (
            <div key={rate.segmentId ?? "default"} className="grid gap-3 rounded-lg border border-line p-3 md:grid-cols-2">
              <FormField id={`rate-${i}`} label={`${rate.label} (₹)`} error={errors.rates?.[i]?.price}>
                <Input id={`rate-${i}`} inputMode="decimal" {...register(`rates.${i}.price`)} />
              </FormField>
              <FormField id={`rate-turnaround-${i}`} label="Turnaround (optional)" error={errors.rates?.[i]?.turnaround}>
                <Input id={`rate-turnaround-${i}`} placeholder="e.g. Up to 10 working days" {...register(`rates.${i}.turnaround`)} />
              </FormField>
            </div>
          ))}
        </section>
      )}

      {commission && (
        <section className="space-y-3">
          <h4 className={heading}>Commission slabs</h4>
          <p className="text-sm text-muted">
            Each slab runs until the next one starts. "From ₹10,00,000" includes that amount; "Above ₹10,00,000" starts just after it.
          </p>
          {slabs.fields.map((slab, i) => {
            const slabErrors = errors.slabs?.[i];
            return (
              <div key={slab.id} className="grid items-start gap-3 rounded-lg border border-line p-3 md:grid-cols-[8rem_1fr_1fr_auto]">
                <FormField id={`slab-mode-${i}`} label="Starts">
                  <Select id={`slab-mode-${i}`} {...register(`slabs.${i}.mode`)}>
                    <option value="from">From</option>
                    <option value="above">Above</option>
                  </Select>
                </FormField>
                <FormField id={`slab-amount-${i}`} label="Monthly sales (₹)" error={slabErrors?.amount}>
                  <Input id={`slab-amount-${i}`} inputMode="numeric" {...register(`slabs.${i}.amount`)} />
                </FormField>
                <FormField id={`slab-percent-${i}`} label="Commission (%)" error={slabErrors?.percent}>
                  <Input id={`slab-percent-${i}`} inputMode="decimal" {...register(`slabs.${i}.percent`)} />
                </FormField>
                <button
                  type="button"
                  aria-label={`Remove slab ${i + 1}`}
                  onClick={() => slabs.remove(i)}
                  className="cursor-pointer rounded-md p-3 text-red-600 md:mt-7"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
          {(errors.slabs?.message ?? errors.slabs?.root?.message) && (
            <p role="alert" className="text-sm text-red-600">{errors.slabs.message ?? errors.slabs.root.message}</p>
          )}
          <button type="button" onClick={() => slabs.append(emptySlab)} className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#268b1a]">
            <Plus size={16} /> Add slab
          </button>
        </section>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{serviceErrorMessage(error)}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Cancel</button>
        <button type="submit" disabled={isPending} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
          {isPending ? "Saving..." : "Save plan"}
        </button>
      </div>
    </form>
  );
}
