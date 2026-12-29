import { FormField, Input, Select } from "../../../../../components/ui/FormField";
import CatalogueListPage from "../../catalogue-shared/CatalogueListPage";
import { marketplaceResource, segmentResource } from "../../catalogue-shared/resource";
import { marketplaceSchema } from "../schemas/marketplaceSchema";

// Only active segments can be chosen, but the current one always stays visible
function SegmentField({ register, error, current }) {
  const { data, isError } = segmentResource.useOptions();
  const active = data?.segments ?? [];
  const segments = current && !active.some((s) => s.id === current.id) ? [current, ...active] : active;

  return (
    <FormField
      id="segmentId"
      label="Segment"
      required
      error={error ?? (isError ? { message: "Couldn't load the segments." } : undefined)}
    >
      <Select id="segmentId" {...register("segmentId")}>
        <option value="">Select segment</option>
        {segments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </Select>
    </FormField>
  );
}

const config = {
  title: "Marketplaces",
  noun: "Marketplace",
  itemsKey: "marketplaces",
  resource: marketplaceResource,
  schema: marketplaceSchema,
  empty: { name: "", code: "", segmentId: "", logoUrl: "", sortOrder: "0" },
  toForm: (r) => ({
    name: r.name,
    code: r.code,
    segmentId: r.segmentId,
    logoUrl: r.logoUrl ?? "",
    sortOrder: String(r.sortOrder),
  }),
  toPayload: (v) => ({
    ...v,
    code: v.code.trim().toUpperCase(),
    logoUrl: v.logoUrl || null,
    sortOrder: Number(v.sortOrder || 0),
  }),
  columns: [
    { label: "Name", render: (r) => r.name },
    { label: "Code", render: (r) => r.code },
    { label: "Segment", render: (r) => r.segment?.name ?? "-" },
    { label: "Sort order", render: (r) => r.sortOrder },
  ],
  renderFields: (register, errors, record) => (
    <>
      <FormField id="name" label="Name" required error={errors.name}>
        <Input id="name" placeholder="e.g. Amazon" {...register("name")} />
      </FormField>
      <FormField id="code" label="Code" required error={errors.code}>
        <Input id="code" placeholder="e.g. AMAZON" {...register("code")} />
      </FormField>
      <SegmentField register={register} error={errors.segmentId} current={record?.segment} />
      <FormField id="sortOrder" label="Sort order" error={errors.sortOrder}>
        <Input id="sortOrder" type="number" min="0" {...register("sortOrder")} />
      </FormField>
      <FormField id="logoUrl" label="Logo URL" error={errors.logoUrl} className="md:col-span-full">
        <Input id="logoUrl" type="url" placeholder="https://..." {...register("logoUrl")} />
      </FormField>
    </>
  ),
};

export default function ManageMarketplacesPage() {
  return <CatalogueListPage config={config} />;
}