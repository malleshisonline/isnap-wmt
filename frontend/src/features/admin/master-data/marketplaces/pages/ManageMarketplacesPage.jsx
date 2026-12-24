import { FormField, Input, Select } from "../../../../../components/ui/FormField";
import CatalogueListPage from "../../catalogue-shared/CatalogueListPage";
import { marketplaceResource } from "../../catalogue-shared/resource";
import { marketplaceSchema } from "../schemas/marketplaceSchema";

const config = {
  title: "Marketplaces",
  noun: "Marketplace",
  itemsKey: "marketplaces",
  resource: marketplaceResource,
  schema: marketplaceSchema,
  empty: { name: "", code: "", type: "ECOMMERCE", logoUrl: "", sortOrder: "0" },
  toForm: (r) => ({
    name: r.name,
    code: r.code,
    type: r.type,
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
    {
      label: "Type",
      render: (r) => r.type === "QUICK_COMMERCE" ? "Quick Commerce" : "Ecommerce",
    },
    { label: "Sort order", render: (r) => r.sortOrder },
  ],
  renderFields: (register, errors) => (
    <>
      <FormField id="name" label="Name" required error={errors.name}>
        <Input id="name" placeholder="e.g. Amazon" {...register("name")} />
      </FormField>
      <FormField id="code" label="Code" required error={errors.code}>
        <Input id="code" placeholder="e.g. AMAZON" {...register("code")} />
      </FormField>
      <FormField id="type" label="Type" required error={errors.type}>
        <Select id="type" {...register("type")}>
          <option value="ECOMMERCE">Ecommerce</option>
          <option value="QUICK_COMMERCE">Quick Commerce</option>
        </Select>
      </FormField>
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