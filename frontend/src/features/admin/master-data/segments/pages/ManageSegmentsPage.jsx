import { FormField, Input } from "../../../../../components/ui/FormField";
import CatalogueListPage from "../../catalogue-shared/CatalogueListPage";
import { segmentResource } from "../../catalogue-shared/resource";
import { segmentSchema } from "../schemas/segmentSchema";

const config = {
  title: "Segments",
  noun: "Segment",
  itemsKey: "segments",
  resource: segmentResource,
  schema: segmentSchema,
  empty: { name: "", code: "", sortOrder: "0" },
  toForm: (r) => ({ name: r.name, code: r.code, sortOrder: String(r.sortOrder) }),
  toPayload: (v) => ({
    name: v.name,
    code: v.code.toUpperCase(),
    sortOrder: Number(v.sortOrder || 0),
  }),
  columns: [
    { label: "Name", render: (r) => r.name },
    { label: "Code", render: (r) => r.code },
    { label: "Marketplaces", render: (r) => r._count?.marketplaces ?? 0 },
    { label: "Sort order", render: (r) => r.sortOrder },
  ],
  renderFields: (register, errors) => (
    <>
      <FormField id="name" label="Name" required error={errors.name}>
        <Input id="name" placeholder="e.g. Quick Commerce and Grocery" {...register("name")} />
      </FormField>
      <FormField id="code" label="Code" required error={errors.code}>
        <Input id="code" placeholder="e.g. QUICK_COMMERCE" {...register("code")} />
      </FormField>
      <FormField id="sortOrder" label="Sort order" error={errors.sortOrder}>
        <Input id="sortOrder" type="number" min="0" {...register("sortOrder")} />
      </FormField>
    </>
  ),
};

export default function ManageSegmentsPage() {
  return <CatalogueListPage config={config} />;
}
