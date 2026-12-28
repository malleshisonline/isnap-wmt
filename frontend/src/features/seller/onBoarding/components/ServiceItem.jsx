import { Camera, Check, Megaphone, Package, ShoppingBag, Store, Truck } from "lucide-react";
import { rupees } from "../schemas/serviceSelectionSchema";

const ICONS = [
  [/market|digital/i, Megaphone], [/logistic/i, Truck], [/store/i, Store],
  [/photo|video/i, Camera], [/launch/i, ShoppingBag],
];

const priceLabel = (s) => {
  if (s.pricingModel === "SALES_BAND") {
    return s.estimatedPrice == null ? "Price pending Admin sales input" : rupees(s.estimatedPrice);
  }
  if (s.pricingModel === "QUOTE") {
    return s.startingPrice == null ? "Custom quote" : `From ${rupees(s.startingPrice)}`;
  }
  if (s.startingPrice == null) return "Price on request";
  if (s.pricingModel === "PER_PRODUCT") return `${rupees(s.startingPrice)} / SKU / marketplace`;
  if (s.pricingModel === "MARKETPLACE") return `From ${rupees(s.startingPrice)} / marketplace`;
  return s.pricingModel === "FIXED" ? rupees(s.startingPrice) : `From ${rupees(s.startingPrice)}`;
};

// layout: "card" for marketplace services, "row" for everything else
export default function ServiceItem({ service, selected, onToggle, layout }) {
  const Icon = ICONS.find(([pattern]) => pattern.test(service.name))?.[1] ?? Package;
  const card = layout === "card";

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={`relative flex w-full cursor-pointer items-center gap-4 rounded-xl border p-4 transition hover:border-[#268b1a] ${card ? "flex-col text-center" : "text-left"} ${selected ? "border-[#268b1a] bg-green-50" : "border-line bg-surface"}`}
    >
      <Icon size={card ? 34 : 30} className="shrink-0 text-[#1f6b1f]" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{service.name}</span>
        {service.description && <span className="mt-1 block text-xs text-muted">{service.description}</span>}
      </span>
      <span className="text-sm font-semibold text-[#268b1a]">{priceLabel(service)}</span>
      <span className={`grid size-6 shrink-0 place-items-center border ${card ? "absolute right-3 top-3 rounded-full" : "rounded-md"} ${selected ? "border-[#268b1a] bg-[#268b1a] text-white" : "border-line"}`}>
        {selected && <Check size={14} />}
      </span>
    </button>
  );
}
