import { FormField, Input, Textarea } from "../../../../../components/ui/FormField";
import CatalogueListPage from "../../catalogue-shared/CatalogueListPage";
import { groupResource } from "../../catalogue-shared/resource";
import { groupSchema } from "../schemas/groupSchema";

const config = {
  title: "Service Groups",
  noun: "Service Group",
  itemsKey: "groups",
  resource: groupResource,
  schema: groupSchema,
  empty: { name: "", description: "", sortOrder: "0" },
  toForm: (r) => ({ name: r.name, description: r.description ?? "", sortOrder: String(r.sortOrder) }),
  toPayload: (v) => ({ ...v, description: v.description || null, sortOrder: Number(v.sortOrder || 0) }),
  columns: [
    { label: "Name", render: (r) => r.name },
    { label: "Services", render: (r) => r._count?.services ?? 0 },
    { label: "Description", render: (r) => r.description || "-" },
    { label: "Sort order", render: (r) => r.sortOrder },
  ],
  renderFields: (register, errors) => (
    <>
      <FormField id="name" label="Name" required error={errors.name}>
        <Input id="name" placeholder="e.g. Marketplace Management" {...register("name")} />
      </FormField>
      <FormField id="description" label="Description" error={errors.description} className="md:col-span-full">
        <Textarea id="description" {...register("description")} />
      </FormField>
      <FormField id="sortOrder" label="Sort order (0 to 10, lowest first)" error={errors.sortOrder}>
        <Input id="sortOrder" type="number" min="0" max="10" {...register("sortOrder")} />
      </FormField>
    </>
  ),
};

export default function ManageServiceGroupsPage() {
  return <CatalogueListPage config={config} />;
}
