import { useState } from "react";
import { marketplaceResource } from "../../catalogue-shared/resource";
import { serviceErrorMessage, useSaveMarketplaces } from "../hooks/useServices";
import { toast } from "../../../../../lib/toast";
import Loading from "../../../../../components/ui/Loading";

// Active marketplaces, plus any already ticked that have since been deactivated
const groupBySegment = (options, linked) => {
  const all = [...options, ...linked.filter((m) => !options.some((o) => o.id === m.id))];
  const segments = new Map();
  for (const marketplace of all) {
    const { id, name, status } = marketplace.segment;
    if (!segments.has(id)) segments.set(id, { id, name, inactive: status === "INACTIVE", marketplaces: [] });
    segments.get(id).marketplaces.push(marketplace);
  }
  return [...segments.values()];
};

export default function MarketplacesTab({ service, readOnly }) {
  const [needsMarketplaces, setNeedsMarketplaces] = useState(service.needsMarketplaces);
  const [selected, setSelected] = useState(() => new Set(service.marketplaces.map((m) => m.id)));
  const { data, isPending: loading, isError } = marketplaceResource.useOptions();
  const { mutate, isPending, error } = useSaveMarketplaces();
  const segments = groupBySegment(data?.marketplaces ?? [], service.marketplaces);

  const tick = (ids, checked) =>
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });

  const save = () =>
    mutate(
      { id: service.id, payload: { needsMarketplaces, marketplaceIds: needsMarketplaces ? [...selected] : [] } },
      { onSuccess: () => toast.success(`Marketplaces saved for ${service.name}.`) },
    );

  return (
    <div className="space-y-5">
      <fieldset disabled={readOnly} className="min-w-0 space-y-5">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={needsMarketplaces}
            onChange={(e) => setNeedsMarketplaces(e.target.checked)}
            className="size-4 accent-[#3fa535]"
          />
          The seller chooses marketplaces for this service
        </label>

        {needsMarketplaces && loading && <Loading label="Loading marketplaces..." />}
        {needsMarketplaces && isError && <p role="alert" className="text-sm text-red-600">Couldn't load the marketplaces.</p>}
        {needsMarketplaces && segments.map((segment) => {
          const ids = segment.marketplaces.map((m) => m.id);
          const count = ids.filter((id) => selected.has(id)).length;
          const allTicked = count === ids.length;
          return (
            <section key={segment.id} aria-label={segment.name} className="rounded-lg border border-line p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">
                  {segment.name}{segment.inactive && " (inactive)"}
                  <span className="ml-2 font-normal text-muted">{count} of {ids.length}</span>
                </h3>
                {!readOnly && (
                  <button type="button" onClick={() => tick(ids, !allTicked)} className="cursor-pointer text-sm font-medium text-[#268b1a]">
                    {allTicked ? "Clear all" : "Select all"}
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {segment.marketplaces.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={selected.has(m.id)}
                      onChange={(e) => tick([m.id], e.target.checked)}
                      className="size-4 accent-[#3fa535]"
                    />
                    {m.name}{m.status === "INACTIVE" && " (inactive)"}
                  </label>
                ))}
              </div>
            </section>
          );
        })}
      </fieldset>

      {error && <p role="alert" className="text-sm text-red-600">{serviceErrorMessage(error)}</p>}
      {!readOnly && (
        <div className="flex justify-end pt-3">
          <button type="button" disabled={isPending} onClick={save} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
            {isPending ? "Saving..." : "Save marketplaces"}
          </button>
        </div>
      )}
    </div>
  );
}
