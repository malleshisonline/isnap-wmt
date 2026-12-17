import { zodResolver } from "@hookform/resolvers/zod";
import { Upload } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormField, Input, Select } from "../../../../components/ui/FormField";
import { useConvertibleLeads } from "../hooks/useSellers";
import {
  LOGO_MAX_MB,
  sellerEditSchema,
  sellerFormSchema,
} from "../schemas/sellerSchema";
import ServiceRows from "./ServiceRows";
import { useStatesQuery } from "../../master-data/states/hooks/useStates";

export default function SellerForm({
  mode = "create",
  defaultValues,
  seller, // edit/view only
  serviceOptions = [],
  readOnly = false,
  isSubmitting,
  submitLabel,
  serverError,
  onSubmit,
  onCancel,
}) {
  const isEdit = mode === "edit";
  const form = useForm({
    resolver: zodResolver(isEdit ? sellerEditSchema : sellerFormSchema),
    defaultValues,
  });
  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors },
  } = form;
  const leads = useConvertibleLeads({ enabled: !isEdit });
  const [logo, setLogo] = useState(null);
  const states = useStatesQuery();
  const [logoError, setLogoError] = useState("");
  const currentLogo = seller?.sellerProfile?.businessLogoUrl;
  const stateNames = (states?.data?.states ?? [])
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const saved = defaultValues.state;
  if (saved && !stateNames.includes(saved)) stateNames.unshift(saved);

  const pickLead = (id) => {
    const lead = leads.data?.find((l) => l.id === id);
    if (!lead) return;
    setValue("businessName", lead.businessName ?? "");
    setValue("sellerName", lead.customerName ?? "");
    setValue("mobileNumber", (lead.phone ?? "").replace(/^\+91/, ""));
    setValue("email", lead.email ?? "");
    setValue("referredBy", lead.referredBy ?? "");
  };

  const pickLogo = (file) => {
    setLogoError("");
    if (!file) return setLogo(null);
    if (!file.type.startsWith("image/"))
      return setLogoError("Choose an image file.");
    if (file.size > LOGO_MAX_MB * 1024 * 1024)
      return setLogoError(`The logo must be ${LOGO_MAX_MB} MB or smaller.`);
    setLogo(file);
  };

  const linkedLead = seller?.sellerProfile?.lead;

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => onSubmit(values, logo))}
      className="flex min-h-full flex-col"
    >
      <fieldset
        disabled={readOnly}
        className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3"
      >
        {/* <h2 className="text-lg font-semibold text-ink md:col-span-full">Lead</h2> */}

        {!isEdit ? (
          <FormField
            id="leadId"
            label="Select Lead"
            className="md:col-span-1"
          >
            <Select
              id="leadId"
              disabled={leads.isPending}
              {...register("leadId", {
                onChange: (e) => pickLead(e.target.value),
              })}
            >
              <option value="">
                {leads.isPending
                  ? "Loading clients..."
                  : leads.isError
                    ? "Unable to load clients"
                    : leads.data?.length
                      ? "Select Lead"
                      : "No eligible leads found"}
              </option>
              {leads.data?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.customerName}
                  {l.businessName ? ` - ${l.businessName}` : ""}
                </option>
              ))}
            </Select>
            {leads.isError && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                Couldn't load existing leads. Please try again.
              </p>
            )}
          </FormField>
        ) : (
          <p className="text-sm text-muted md:col-span-full">
            {linkedLead
              ? `Converted from lead: ${linkedLead.customerName}`
              : "Not linked to a lead."}
          </p>
        )}
        <div className="hidden xl:col-span-2 xl:block" />

        <FormField
          id="businessName"
          label="Business Name"
          required
          error={errors.businessName}
        >
          <Input
            id="businessName"
            placeholder="Business Name"
            {...register("businessName")}
          />
        </FormField>
        <FormField
          id="sellerName"
          label="Seller Name"
          required
          error={errors.sellerName}
        >
          <Input
            id="sellerName"
            placeholder="Seller Name"
            {...register("sellerName")}
          />
        </FormField>
        <FormField
          id="mobileNumber"
          label="Mobile Number"
          required
          error={errors.mobileNumber}
        >
          <Input
            id="mobileNumber"
            inputMode="numeric"
            maxLength={10}
            placeholder="Contact Number"
            {...register("mobileNumber")}
          />
        </FormField>

        <FormField
          id="spocName"
          label="SPOC Name"
          required
          error={errors.spocName}
        >
          <Input
            id="spocName"
            placeholder="SPOC Name"
            {...register("spocName")}
          />
        </FormField>
        <FormField
          id="spocMobileNumber"
          label="SPOC Mobile Number"
          required
          error={errors.spocMobileNumber}
        >
          <Input
            id="spocMobileNumber"
            inputMode="numeric"
            maxLength={10}
            placeholder="SPOC Mobile Number"
            {...register("spocMobileNumber")}
          />
        </FormField>
        <FormField id="email" label="Email Id" required error={errors.email}>
          {isEdit ? (
            <Input id="email" value={seller.email} readOnly disabled />
          ) : (
            <Input
              id="email"
              type="email"
              placeholder="Email Id"
              {...register("email")}
            />
          )}
        </FormField>
        {/*
        <FormField id="state" label="State" required error={errors.state}>
          <Input id="state" placeholder="State" {...register("state")} />
        </FormField> */}
        <FormField id="state" label="State" required error={errors.state}>
          <Select id="state" {...register("state")}>
            <option value="">
              {states.isPending ? "Loading states..." : "Select state"}
            </option>
            {stateNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
          {states.isError && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              Couldn't load states.
            </p>
          )}
        </FormField>
        <FormField id="city" label="City" required error={errors.city}>
          <Input id="city" placeholder="City" {...register("city")} />
        </FormField>
        <FormField
          id="gstNumber"
          label="GST Number"
          required
          error={errors.gstNumber}
        >
          <Input
            id="gstNumber"
            maxLength={15}
            placeholder="GST Number"
            {...register("gstNumber")}
          />
        </FormField>

        <FormField id="referredBy" label="Referred by">
          <Input
            id="referredBy"
            placeholder="Referred by"
            {...register("referredBy")}
          />
        </FormField>
        <FormField id="address" label="Address">
          <Input id="address" placeholder="Address" {...register("address")} />
        </FormField>
        <FormField id="logo" label="Upload Business Logo">
          <div className="flex items-center gap-3">
            {!logo && currentLogo && (
              <img
                src={currentLogo}
                alt="Current logo"
                className="size-12 rounded-md border border-line object-contain"
              />
            )}
            <label className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-field px-4 text-sm text-muted">
              <Upload size={16} />
              <span className="truncate">
                {logo
                  ? logo.name
                  : currentLogo
                    ? "Replace file"
                    : "Choose file"}
              </span>
              <input
                id="logo"
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={readOnly}
                onChange={(e) => pickLogo(e.target.files[0])}
              />
            </label>
          </div>
          {logoError && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {logoError}
            </p>
          )}
        </FormField>

        <ServiceRows
          form={form}
          services={serviceOptions}
          readOnly={readOnly}
        />
      </fieldset>

      {serverError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {serverError}
        </p>
      )}

      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button
          type="button"
          onClick={onCancel}
          className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink"
        >
          {readOnly ? "Close" : "Cancel"}
        </button>
        {!readOnly && (
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
