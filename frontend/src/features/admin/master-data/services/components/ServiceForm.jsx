import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../../components/ui/FormField";
import { groupResource, marketplaceResource } from "../../catalogue-shared/resource";
import { defaultSalesBands, emptySalesBand, emptyTier, serviceSchema } from "../schemas/serviceSchema";

const box = "space-y-4 rounded-lg border border-line p-4";
const addButton = "flex cursor-pointer items-center gap-2 text-sm font-medium text-[#268b1a]";
const removeButton = "cursor-pointer justify-self-end rounded-md p-2 text-red-600";
const heading = "text-sm font-semibold text-ink";

const withLinked = (options = [], linked = []) => [
  ...options,
  ...linked.filter((item) => item && !options.some((o) => o.id === item.id)),
];

export default function ServiceForm({
  defaultValues, teams, teamsLoading, teamsError, onSubmit, onCancel,
  isSubmitting, submitLabel, serverError, readOnly = false,
}) {
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(serviceSchema),
    defaultValues,
  });
  const tiers = useFieldArray({ control, name: "priceTiers" });
  const durations = useFieldArray({ control, name: "durations" });
  const salesBands = useFieldArray({ control, name: "salesBands" });
  const [model, needsMarketplaces, selected, tierValues, durationValues, marketplacePriceValues, salesBandValues] = useWatch({
    control,
    name: ["pricingModel", "needsMarketplaces", "marketplaceIds", "priceTiers", "durations", "marketplacePrices", "salesBands"],
  });

  const groups = withLinked(groupResource.useOptions().data?.groups, [defaultValues.linkedGroup]);
  const marketplaces = withLinked(
    marketplaceResource.useOptions().data?.marketplaces,
    defaultValues.linkedMarketplaces,
  );

  const toggle = (id) => {
    const nextIds = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    setValue("marketplaceIds", nextIds, { shouldValidate: true });
    if (model === "MARKETPLACE") {
      setValue(
        "marketplacePrices",
        selected.includes(id)
          ? marketplacePriceValues.filter((item) => item.marketplaceId !== id)
          : [...marketplacePriceValues, { marketplaceId: id, price: "" }],
        { shouldValidate: true },
      );
    }
  };
  const setDefault = (index) =>
    durationValues.forEach((_, i) => setValue(`durations.${i}.isDefault`, i === index));

  const field = (name, label, error, props = {}) => (
    <FormField id={name} label={label} error={error}>
      <Input id={name} {...props} {...register(name)} />
    </FormField>
  );
  const money = { type: "number", min: "0", step: "0.01" };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex min-h-full flex-col">
      <fieldset disabled={readOnly} className="min-w-0 space-y-5">
        <div className="grid gap-5 md:grid-cols-2">
          {field("name", "Service name", errors.name, { placeholder: "e.g. Business Launch" })}
          {field("serviceCode", "Service code", errors.serviceCode, { placeholder: "e.g. BUSINESS-LAUNCH" })}
          <FormField id="groupId" label="Group" required error={errors.groupId}>
            <Select id="groupId" {...register("groupId")}>
              <option value="">Select group</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
          </FormField>
          <FormField id="teamId" label="Team" required error={errors.teamId}>
            <Select id="teamId" {...register("teamId")} disabled={readOnly || teamsLoading || Boolean(teamsError)}>
              <option value="">{teamsLoading ? "Loading teams..." : "Select team"}</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </FormField>
          <FormField id="pricingModel" label="Pricing type" required error={errors.pricingModel}>
            <Select id="pricingModel" {...register("pricingModel", {
              onChange: (event) => {
                if (event.target.value === "MARKETPLACE") {
                  setValue("needsMarketplaces", true, { shouldValidate: true });
                }
                if (event.target.value === "SALES_BAND" && !salesBandValues?.length) {
                  setValue("salesBands", defaultSalesBands, { shouldValidate: true });
                }
              },
            })}>
              <option value="FIXED">Fixed price</option>
              <option value="TIERED">By number of products (tiers)</option>
              <option value="QUOTE">"From" price, quoted by sales</option>
              <option value="MARKETPLACE">Price per marketplace</option>
              <option value="PER_PRODUCT">Price per product / SKU</option>
              <option value="SALES_BAND">KAM monthly sales percentage</option>
            </Select>
          </FormField>
          {field("sortOrder", "Sort order", errors.sortOrder, { type: "number", min: "0" })}
          <FormField id="description" label="Description" className="md:col-span-full">
            <Textarea id="description" {...register("description")} />
          </FormField>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" disabled={model === "MARKETPLACE"} {...register("needsMarketplaces")} />
          Seller must choose marketplaces
        </label>
        {needsMarketplaces && (
          <div>
            <div className="flex flex-wrap gap-4">
              {marketplaces.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={selected.includes(m.id)} onChange={() => toggle(m.id)} />
                  {m.name}
                </label>
              ))}
            </div>
            {errors.marketplaceIds && <p role="alert" className="mt-2 text-sm text-red-600">{errors.marketplaceIds.message}</p>}
          </div>
        )}

        {model === "QUOTE" && field("fromPrice", "From price (₹)", errors.fromPrice, money)}

        {model === "MARKETPLACE" && (
          <section className="space-y-3">
            <h3 className={heading}>Price by marketplace</h3>
            {marketplaces.filter((marketplace) => selected.includes(marketplace.id)).map((marketplace) => {
              const index = marketplacePriceValues.findIndex((item) => item.marketplaceId === marketplace.id);
              if (index < 0) return null;
              const label = marketplace.type === "QUICK_COMMERCE" ? "Quick Commerce" : "E-commerce";
              return (
                <div key={marketplace.id} className="grid gap-4 md:grid-cols-2">
                  <p className="self-center text-sm text-ink">{marketplace.name} ({label})</p>
                  {field(`marketplacePrices.${index}.price`, "Price per marketplace (₹)", errors.marketplacePrices?.[index]?.price, money)}
                </div>
              );
            })}
          </section>
        )}

        {model === "PER_PRODUCT" && (
          <section className="grid gap-5 md:grid-cols-2">
            {field("unitPrice", "Price per SKU × marketplace (₹)", errors.unitPrice, money)}
            <p className="self-center text-sm text-muted">The seller enters the product count. The price is multiplied by each selected marketplace.</p>
            <div className="md:col-span-full">
              <h3 className={heading}>Optional image creation add-on</h3>
              <div className="mt-3 grid gap-5 md:grid-cols-2">
                {field("imagesPerProduct", "Images per SKU", errors.imagesPerProduct, { type: "number", min: "1", step: "1" })}
                {field("imagePricePerImage", "Price per image (₹)", errors.imagePricePerImage, money)}
              </div>
            </div>
          </section>
        )}

        {model === "SALES_BAND" && (
          <section className="space-y-3">
            <h3 className={heading}>Monthly sales commission bands</h3>
            {salesBands.fields.map((item, i) => {
              const e = errors.salesBands?.[i];
              return (
                <div key={item.id} className={box}>
                  <div className="grid gap-4 md:grid-cols-4">
                    {field(`salesBands.${i}.label`, "Band label", e?.label)}
                    {field(`salesBands.${i}.minSales`, "Minimum sales (₹)", e?.minSales, money)}
                    {field(`salesBands.${i}.maxSales`, "Maximum sales (blank = no limit)", e?.maxSales, money)}
                    {field(`salesBands.${i}.commissionPercent`, "Service fee (%)", e?.commissionPercent, { type: "number", min: "0", max: "100", step: "0.01" })}
                  </div>
                  {!readOnly && (
                    <button type="button" onClick={() => salesBands.remove(i)} className={removeButton}>
                      <Trash2 size={16} /> Remove band
                    </button>
                  )}
                </div>
              );
            })}
            {!readOnly && <button type="button" onClick={() => salesBands.append(emptySalesBand)} className={addButton}><Plus size={16} /> Add sales band</button>}
          </section>
        )}

        {model === "FIXED" && (
          <div className="grid gap-5 md:grid-cols-2">
            {field("priceTiers.0.basePrice", "Price (₹)", errors.priceTiers?.[0]?.basePrice, money)}
            {needsMarketplaces && field("priceTiers.0.extraMarketplacePrice", "Each extra marketplace (₹)", errors.priceTiers?.[0]?.extraMarketplacePrice, money)}
          </div>
        )}

        {model === "TIERED" && (
          <section className="space-y-3">
            <h3 className={heading}>Price tiers</h3>
            {tiers.fields.map((item, i) => {
              const e = errors.priceTiers?.[i];
              return (
                <div key={item.id} className={box}>
                  <div className="grid gap-4 md:grid-cols-3">
                    {field(`priceTiers.${i}.label`, "Label", e?.label, { placeholder: "Up to 25 Products" })}
                    {field(`priceTiers.${i}.minProducts`, "From products", e?.minProducts, { type: "number", min: "1" })}
                    {field(`priceTiers.${i}.maxProducts`, "To (blank = no limit)", e?.maxProducts, { type: "number", min: "1" })}
                    {!tierValues[i]?.isCustomQuote && field(`priceTiers.${i}.basePrice`, "Price (₹)", e?.basePrice, money)}
                    {!tierValues[i]?.isCustomQuote && needsMarketplaces && field(`priceTiers.${i}.extraMarketplacePrice`, "Each extra marketplace (₹)", e?.extraMarketplacePrice, money)}
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input type="checkbox" {...register(`priceTiers.${i}.isCustomQuote`)} />
                      Custom quote
                    </label>
                    {!readOnly && tiers.fields.length > 1 && (
                      <button type="button" aria-label={`Remove tier ${i + 1}`} onClick={() => tiers.remove(i)} className={removeButton}><Trash2 size={16} /></button>
                    )}
                  </div>
                </div>
              );
            })}
            {!readOnly && <button type="button" onClick={() => tiers.append(emptyTier)} className={addButton}><Plus size={16} /> Add tier</button>}
          </section>
        )}

        {["FIXED", "TIERED"].includes(model) && (
          <section className="space-y-3">
            <h3 className={heading}>Durations</h3>
            {durations.fields.map((item, i) => {
              const e = errors.durations?.[i];
              return (
                <div key={item.id} className={box}>
                  <div className="grid gap-4 md:grid-cols-3">
                    {field(`durations.${i}.months`, "Months", e?.months, { type: "number", min: "1" })}
                    {field(`durations.${i}.label`, "Label (optional)", e?.label)}
                    {field(`durations.${i}.priceFactor`, "Price multiplier", e?.priceFactor, { type: "number", min: "0", step: "0.001" })}
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input type="radio" name="defaultDuration" checked={Boolean(durationValues[i]?.isDefault)} onChange={() => setDefault(i)} />
                      Default
                    </label>
                    {!readOnly && (
                      <button type="button" aria-label={`Remove duration ${i + 1}`} onClick={() => durations.remove(i)} className={removeButton}><Trash2 size={16} /></button>
                    )}
                  </div>
                </div>
              );
            })}
            {!readOnly && (
              <button type="button" onClick={() => durations.append({ months: "", label: "", priceFactor: "1", isDefault: !durationValues.length })} className={addButton}>
                <Plus size={16} /> Add duration
              </button>
            )}
          </section>
        )}
      </fieldset>

      {teamsError && <p role="alert" className="mt-4 text-sm text-red-600">{teamsError}</p>}
      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}
      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">
          {readOnly ? "Close" : "Cancel"}
        </button>
        {!readOnly && (
          <button type="submit" disabled={isSubmitting || teamsLoading || Boolean(teamsError)} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
