import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import SelectionSummary from "../components/SelectionSummary";
import ServiceCard from "../components/ServiceCard";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { useSaveServices, useServices } from "../hooks/useServiceSelection";
import {
  formatPaise, isSelected, linesFor, problemWith, readChoice, toPayload, totalsOf,
} from "../schemas/serviceSelectionSchema";
import { toast } from "../../../../lib/toast";
import Loading from "../../../../components/ui/Loading";

export default function SelectServicesPage() {
  const { profile } = useOutletContext();
  const navigate = useNavigate();
  const storageKey = `onboardingServices:${profile.id}`;
  const [choices, setChoices] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey)) ?? {};
    } catch {
      return {};
    }
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const { data: groups = [], isPending, error, refetch } = useServices();
  const save = useSaveServices();

  // keeps the selection when the seller goes Back or refreshes
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(choices));
    } catch {
      // Storage can be blocked. The screen still works without it.
    }
  }, [storageKey, choices]);

  const entries = groups.flatMap((group) => group.services)
    .map((service) => ({ service, choice: readChoice(service, choices[service.id]) }));
  const choiceOf = new Map(entries.map(({ service, choice }) => [service.id, choice]));
  const selected = entries.filter(({ service, choice }) => isSelected(service, choice));
  const { monthly, payableNow } = totalsOf(selected.flatMap(({ service, choice }) => linesFor(service, choice)));

  const clearMessages = (id) => {
    setErrors((current) => ({ ...current, [id]: undefined }));
    setFormError("");
    save.reset();
  };
  const change = (service, patch) => {
    clearMessages(service.id);
    setChoices((current) => ({
      ...current,
      [service.id]: { ...readChoice(service, current[service.id]), ...patch },
    }));
  };
  const clear = (service) => {
    clearMessages(service.id);
    setChoices((current) => ({ ...current, [service.id]: undefined }));
  };

  const submit = () => {
    if (!selected.length) return setFormError("Choose at least one marketplace for a service you need.");

    const problems = selected.map(({ service, choice }) => [service.id, problemWith(service, choice)])
      .filter(([, message]) => message);
    setErrors(Object.fromEntries(problems));
    if (problems.length) {
      setFormError("Some services need more details. Check the messages above.");
      document.getElementById(`service-${problems[0][0]}`)?.scrollIntoView({ behavior: "smooth" });
      return undefined;
    }

    setFormError("");
    return save.mutate(toPayload(selected), {
      // Needed when the seller came back to edit: the status is unchanged, so the guard does not move them
      onSuccess: () => {
        toast.success("Services saved. Review your agreement.");
        navigate("/onboarding/contract", { replace: true });
      },
    });
  };

  if (isPending) return <Loading label="Loading services..." />;
  if (error) {
    return (
      <div role="alert">
        <p className="text-red-600">{onboardingErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className="mt-3 cursor-pointer rounded-md border border-line px-5 py-2 text-ink">Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-4">
        <h1 className="text-3xl font-bold text-ink">Select Services</h1>
        <p className="mt-1 text-muted">Pick the marketplaces you want under each service you need. Prices exclude GST.</p>
      </div>

      {entries.length === 0 && <p className="text-muted">No services are available yet. Contact your sales manager.</p>}

      {groups.map((group) => (
        <div key={group.id} className="space-y-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-[#268b1a] dark:text-green-400">{group.name}</p>
            {group.description && <p className="text-sm text-muted">{group.description}</p>}
          </div>
          {group.services.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              choice={choiceOf.get(service.id)}
              error={errors[service.id]}
              onChange={(patch) => change(service, patch)}
              onClear={() => clear(service)}
            />
          ))}
        </div>
      ))}

      {selected.length > 0 && <SelectionSummary selected={selected} />}

      <div className="sticky bottom-0 -mx-4 space-y-3 border-t border-line bg-surface px-4 py-3 md:-mx-8 md:px-8">
        {(formError || save.error) && (
          <p role="alert" className="text-sm text-red-600">{formError || onboardingErrorMessage(save.error)}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => navigate("/onboarding/business-info", { state: { back: true } })} className="flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-[#1f6b1f] bg-surface px-5 font-semibold text-ink">
            <ArrowLeft size={18} /> Back
          </button>
          {selected.length > 0 && (
            <p className="order-first w-full text-sm text-muted sm:order-none sm:w-auto">
              Payable now <b className="text-lg text-ink">{formatPaise(payableNow)}</b>
              {monthly.amount > 0 && <> + <b className="text-ink">{formatPaise(monthly.amount + monthly.gst)}</b> per month</>}
              <span className="block text-xs">Including GST</span>
            </p>
          )}
          <button type="button" onClick={submit} disabled={save.isPending} className="flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-[#14461a] px-6 font-semibold text-white disabled:opacity-60">
            {save.isPending ? "Saving..." : "Save & Continue"} <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
