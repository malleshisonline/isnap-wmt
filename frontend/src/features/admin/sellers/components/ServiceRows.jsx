import { CirclePlus, Trash2 } from "lucide-react";
import { useFieldArray } from "react-hook-form";
import { Input, Select } from "../../../../components/ui/FormField";
import { emptyServiceRow } from "../schemas/sellerSchema";

export default function ServiceRows({ form, services, readOnly }) {
  const { register, control, setValue, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "services" });
  const rows = watch("services");
  const byId = new Map(services.map((s) => [s.id, s]));

  const prefill = (index, id) => {
    const s = byId.get(id);
    if (!s) return;
    const quotePending = ["QUOTE", "SALES_BAND"].includes(s.pricingModel);
    setValue(`services.${index}.cost`, quotePending ? "" : s.startingPrice == null ? "" : String(s.startingPrice));
    setValue(`services.${index}.quotePending`, quotePending);
    setValue(`services.${index}.duration`, "");
    setValue(`services.${index}.noOfDays`, "");
  };

  const rowError = (i, key) => errors.services?.[i]?.[key]?.message;
  const listError = errors.services?.root?.message ?? errors.services?.message;
  const taken = (i) => new Set(rows.filter((_, idx) => idx !== i).map((r) => r.serviceId));

  return (
    <div className="md:col-span-full">
      <p className="mb-2 text-sm text-ink">List of Services</p>

      {fields.map((field, i) => (
        <div key={field.id} className="mb-3 grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_1.2fr_auto]">
          <div>
            <Select aria-label="Service" {...register(`services.${i}.serviceId`, { onChange: (e) => prefill(i, e.target.value) })}>
              <option value="">Select</option>
              {services.map((s) => (
                <option key={s.id} value={s.id} disabled={taken(i).has(s.id)}>{s.name}</option>
              ))}
            </Select>
            <p className="mt-1 text-xs text-red-600">{rowError(i, "serviceId")}</p>
          </div>
          <div>
            <Input
              aria-label="Cost"
              type="number"
              min="0"
              step="0.01"
              placeholder={byId.get(rows[i]?.serviceId)?.pricingModel === "QUOTE" ? "Final quote" : "Amount"}
              readOnly={byId.get(rows[i]?.serviceId)?.pricingModel === "SALES_BAND"}
              {...register(`services.${i}.cost`, {
                onChange: () => {
                  if (byId.get(rows[i]?.serviceId)?.pricingModel !== "SALES_BAND") {
                    setValue(`services.${i}.quotePending`, false);
                  }
                },
              })}
            />
            <p className="mt-1 text-xs text-red-600">{rowError(i, "cost")}</p>
            {byId.get(rows[i]?.serviceId)?.pricingModel === "QUOTE" && (
              <label className="mt-1 flex items-center gap-1 text-xs text-muted">
                <input type="checkbox" {...register(`services.${i}.quotePending`)} />
                Quote pending
              </label>
            )}
            {byId.get(rows[i]?.serviceId)?.pricingModel === "SALES_BAND" && (
              <input type="hidden" {...register(`services.${i}.quotePending`)} />
            )}
          </div>
          <div>
            <Input aria-label="Duration" placeholder="Duration" {...register(`services.${i}.duration`)} />
            <p className="mt-1 text-xs text-red-600">{rowError(i, "duration")}</p>
          </div>
          <div>
            <Input aria-label="Number of days" type="number" min="1" step="1" placeholder="No. of days" {...register(`services.${i}.noOfDays`)} />
            <p className="mt-1 text-xs text-red-600">{rowError(i, "noOfDays")}</p>
          </div>
          <div className="flex h-12 items-center rounded-md border border-line bg-field px-4 text-sm text-muted">
            {byId.get(rows[i]?.serviceId)?.department?.name ?? "Team"}
          </div>
          {!readOnly && (
            <button type="button" onClick={() => remove(i)} aria-label="Remove service" className="grid size-12 cursor-pointer place-items-center rounded-md bg-red-50 text-red-500 dark:bg-red-950/40">
              <Trash2 size={18} />
            </button>
          )}
        </div>
      ))}

      {listError && <p role="alert" className="mb-2 text-xs text-red-600">{listError}</p>}

      {!readOnly && (
        <button type="button" onClick={() => append(emptyServiceRow)} className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#3fa535]">
          <CirclePlus size={22} /> ADD
        </button>
      )}
      {readOnly && fields.length === 0 && <p className="text-sm text-muted">No services.</p>}
    </div>
  );
}