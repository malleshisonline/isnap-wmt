import { useState } from "react";
import { FormField, Input } from "../../../../components/ui/FormField";
import { errorMessage } from "../../../../lib/errorMessage";
import { toast } from "../../../../lib/toast";
import { useGenerateTasks, usePreview } from "../hooks/usePurchasedServices";
import { count, firstStartDate } from "../schemas/deliverySchema";
import TaskLists from "./TaskLists";

export default function GenerateTasks({ service }) {
  const [startDate, setStartDate] = useState(firstStartDate);
  const { data: preview, isFetching, error } = usePreview(service.id, startDate);
  const generate = useGenerateTasks();
  const ready = preview && !isFetching && !error;

  const submit = () =>
    generate.mutate({ id: service.id, startDate }, {
      onSuccess: ({ tasks }) => toast.success(`${count(tasks.length, "task")} generated for ${service.seller.businessName ?? service.seller.sellerName}.`),
    });

  return (
    <section className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-ink">Generate tasks</h3>
        <p className="mt-1 text-sm text-muted">
          Check the list below first. Tasks can be generated only once for this service, and they start unassigned.
        </p>
      </div>
      <FormField id="start-date" label="Start date (deadlines count from here, Monday to Saturday)" required className="max-w-sm">
        <Input id="start-date" type="date" min={firstStartDate()} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </FormField>

      {!startDate && <p className="text-sm text-muted">Choose a start date to see the tasks.</p>}
      {isFetching && <p role="status" className="text-sm text-muted">Preparing the preview...</p>}
      {error && !isFetching && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't prepare the preview.")}</p>}
      {ready && (
        <>
          <TaskLists {...preview} />
          {preview.skipped.length > 0 && (
            <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Not included, because the seller didn&apos;t choose their marketplaces: {preview.skipped.join(", ")}.
            </p>
          )}
          {generate.error && <p role="alert" className="text-sm text-red-600">{errorMessage(generate.error)}</p>}
          <div className="flex justify-end">
            <button type="button" onClick={submit} disabled={generate.isPending} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:opacity-60">
              {generate.isPending ? "Generating..." : "Generate tasks"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
