import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import ServiceItem from "../components/ServiceItem";
import ServiceOptions from "../components/ServiceOptions";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { useCatalog, useSaveServices } from "../hooks/useServiceSelection";
import { defaultChoice, estimate, rupees, selectionSchema, toPayload } from "../schemas/serviceSelectionSchema";

const GST_RATE = 0.18; // confirm with your accountant

export default function SelectServicesPage() {
  const { profile } = useOutletContext();
  const navigate = useNavigate();
  const storageKey = `onboardingSelection:${profile.id}`;
  const [choices, setChoices] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey)) ?? {};
    } catch {
      return {};
    }
  });
  const [formError, setFormError] = useState("");
  const { data: groups = [], isPending, error, refetch } = useCatalog();
  const save = useSaveServices();

  // keeps the selection when the seller goes Back or refreshes
  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(choices));
  }, [storageKey, choices]);

  const services = groups.flatMap((g) => g.services);
  const selected = services.filter((s) => choices[s.id]);
  const prices = selected.map((s) => estimate(s, choices[s.id]));
  const subtotalPaise = prices.reduce((sum, price) => sum + (price == null ? 0 : Math.round(price * 100)), 0);
  const gstPaise = Math.round(subtotalPaise * GST_RATE);
  const quotePending = save.data?.data?.quotePending;

  const reset = () => { setFormError(""); save.reset(); };
  const toggle = (service) => {
    reset();
    setChoices((current) => {
      const next = { ...current };
      if (next[service.id]) delete next[service.id];
      else next[service.id] = defaultChoice(service);
      return next;
    });
  };
  const change = (id, patch) => {
    reset();
    setChoices((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  };

  const submit = () => {
    const result = selectionSchema.safeParse(
      selected.map((s) => ({
        ...choices[s.id],
        serviceId: s.id,
        name: s.name,
        needsMarketplaces: s.needsMarketplaces,
        pricingModel: s.pricingModel,
        productCount: choices[s.id].productCount ?? 1,
        imageCreation: choices[s.id].imageCreation ?? false,
        imagePricePerImage: s.imagePricePerImage,
        imagesPerProduct: s.imagesPerProduct,
      })),
    );
    if (!result.success) return setFormError(result.error.issues[0].message);
    setFormError("");
    save.mutate(toPayload(result.data));
  };

  if (isPending) return <p role="status" className="text-muted">Loading services...</p>;
  if (error) {
    return (
      <div role="alert">
        <p className="text-red-600">{onboardingErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className="mt-3 cursor-pointer rounded-md border border-line px-5 py-2 text-ink">Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-b border-line pb-4">
        <h1 className="text-3xl font-bold text-ink">Select Services</h1>
        <p className="mt-1 text-muted">Choose the services you need. Select applicable marketplaces where required.</p>
      </div>

      {services.length === 0 && <p className="text-muted">No services are available yet. Contact your sales manager.</p>}

      {groups.map((group) => {
        const cards = /market/i.test(group.name) || group.services.some((s) => s.needsMarketplaces);
        const item = (s) => (
          <ServiceItem key={s.id} service={s} layout={cards ? "card" : "row"} selected={Boolean(choices[s.id])} onToggle={() => toggle(s)} />
        );
        const options = (s) => choices[s.id] && (
          <ServiceOptions key={`options-${s.id}`} service={s} choice={choices[s.id]} onChange={(patch) => change(s.id, patch)} />
        );

        return cards ? (
          <section key={group.id} className="space-y-4 rounded-2xl border border-green-200 bg-green-50/60 p-4">
            <div>
              <h2 className="text-lg font-semibold text-ink">{group.name}</h2>
              {group.description && <p className="text-sm text-muted">{group.description}</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{group.services.map(item)}</div>
            {group.services.map(options)}
          </section>
        ) : (
          <section key={group.id} aria-label={group.name} className="space-y-3">
            {group.services.map((s) => (
              <div key={s.id} className="space-y-2">{item(s)}{options(s)}</div>
            ))}
          </section>
        );
      })}

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 text-sm text-ink">
          <span>{selected.length} selected. Estimated {rupees(subtotalPaise / 100)} + GST {rupees(gstPaise / 100)}</span>
          <b className="text-xl">{rupees((subtotalPaise + gstPaise) / 100)}</b>
          {prices.includes(null) && <span className="w-full text-muted">Services needing a quote are not included in this total.</span>}
        </div>
      )}

      {quotePending && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Quote requested. An Admin must enter the final price before you can review and sign the agreement.
        </p>
      )}

      {(formError || save.error) && (
        <p role="alert" className="text-sm text-red-600">{formError || onboardingErrorMessage(save.error)}</p>
      )}

      <div className="flex flex-wrap justify-between gap-3 pt-2">
        <button type="button" onClick={() => navigate("/onboarding/business-info", { state: { back: true } })} className="flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-[#1f6b1f] bg-surface px-8 font-semibold text-ink">
          <ArrowLeft size={18} /> Back
        </button>
        <button type="button" onClick={submit} disabled={save.isPending || quotePending} className="flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-[#14461a] px-8 font-semibold text-white disabled:opacity-60">
          {save.isPending ? "Saving..." : quotePending ? "Quote requested" : "Next: Review & Sign Contract"} {!quotePending && <ArrowRight size={18} />}
        </button>
      </div>
    </div>
  );
}
