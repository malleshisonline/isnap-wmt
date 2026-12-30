import { zodResolver } from "@hookform/resolvers/zod";
import { Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormField, Input, Select } from "../../../../components/ui/FormField";
import { useConvertibleLeads } from "../hooks/useSellers";
import {
  LOGO_MAX_MB,
  sellerCreateSchema,
  sellerEditSchema,
} from "../schemas/sellerSchema";
import { useStatesQuery } from "../../master-data/states/hooks/useStates";
import { toastFormErrors } from "../../../../lib/toast";

export default function SellerForm({
  mode = "create",
  defaultValues,
  seller, // edit/view only
  managerOptions = [],
  currentManagerId,
  initialLeadId, // create only: lead to select once the list has loaded
  isAdmin = false,
  managerOptionsLoading = false,
  readOnly = false,
  isSubmitting,
  submitLabel,
  serverError,
  onSubmit,
  onCancel,
}) {
  const isEdit = mode === "edit";
  const form = useForm({
    resolver: zodResolver(isEdit ? sellerEditSchema : sellerCreateSchema),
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
  const managerId = useWatch({ control: form.control, name: "managerId" });
  const selectedManager = managerOptions.find((manager) => manager.id === managerId);
  const stateNames = (states?.data?.states ?? [])
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const saved = defaultValues.state;
  if (saved && !stateNames.includes(saved)) stateNames.unshift(saved);

  const fillFromLead = useCallback((lead) => {
    setValue("sellerName", lead.customerName ?? "");
    setValue("mobileNumber", (lead.phone ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, ""));
    setValue("email", lead.email ?? "");
  }, [setValue]);

  const pickLead = (id) => {
    const lead = leads.data?.find((l) => l.id === id);
    if (lead) fillFromLead(lead);
  };

  const initialLead = initialLeadId ? leads.data?.find((l) => l.id === initialLeadId) : undefined;
  const initialLeadFilled = useRef(false);
  useEffect(() => {
    // Once only: a background refetch must not undo what the user typed since.
    if (!initialLead || initialLeadFilled.current) return;
    initialLeadFilled.current = true;
    setValue("leadId", initialLead.id);
    fillFromLead(initialLead);
  }, [initialLead, fillFromLead, setValue]);

  useEffect(() => {
    if (!isEdit && !isAdmin && currentManagerId) {
      setValue("managerId", currentManagerId, { shouldValidate: true });
    }
  }, [currentManagerId, isAdmin, isEdit, setValue]);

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
      onSubmit={handleSubmit((values) => onSubmit(values, logo), toastFormErrors)}
      className="flex min-h-full flex-col"
    >
      <fieldset
        disabled={readOnly}
        className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3"
      >
        {!isEdit ? (
          <>
            <FormField id="leadId" label="Select Lead" required error={errors.leadId}>
              <Select
                id="leadId"
                disabled={leads.isPending || leads.isError}
                {...register("leadId", {
                  onChange: (e) => pickLead(e.target.value),
                })}
              >
                <option value="">
                  {leads.isPending
                    ? "Loading leads..."
                    : leads.isError
                      ? "Unable to load leads"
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
            <FormField id="sellerName" label="Seller Name" required error={errors.sellerName}>
              <Input id="sellerName" placeholder="Seller Name" {...register("sellerName")} />
            </FormField>
            <FormField id="email" label="Email Id" required error={errors.email}>
              <Input id="email" type="email" placeholder="Email Id" {...register("email")} />
            </FormField>
            <FormField id="mobileNumber" label="Mobile Number" required error={errors.mobileNumber}>
              <Input
                id="mobileNumber"
                inputMode="numeric"
                maxLength={10}
                placeholder="Contact Number"
                {...register("mobileNumber")}
              />
            </FormField>
            {isAdmin ? (
              <FormField id="managerId" label="Sales Manager" required error={errors.managerId}>
                <Select id="managerId" disabled={managerOptionsLoading} {...register("managerId")}>
                  <option value="">
                    {managerOptionsLoading ? "Loading Sales Managers..." : "Select Sales Manager"}
                  </option>
                  {managerOptions.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.fullName} ({manager.email})
                    </option>
                  ))}
                </Select>
                {!managerOptionsLoading && !managerOptions.length && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    No active Sales Managers are available to assign.
                  </p>
                )}
              </FormField>
            ) : (
              <>
                <input type="hidden" {...register("managerId")} />
                <FormField id="assignedManager" label="Sales Manager">
                  <Input
                    id="assignedManager"
                    value={selectedManager ? `${selectedManager.fullName} (${selectedManager.email})` : ""}
                    readOnly
                    placeholder={managerOptionsLoading ? "Loading your profile..." : "Sales Manager profile unavailable"}
                  />
                </FormField>
              </>
            )}
            {/* {isAdmin && ( */}
              {/* // <FormField id="combinedMonthlySales" label="Combined monthly sales (₹)" error={errors.combinedMonthlySales}> */}
                {/* // <Input id="combinedMonthlySales" type="number" min="0" step="0.01" placeholder="For reference" {...register("combinedMonthlySales")} /> */}
              {/* // </FormField> */}
            {/* // )} */}
          </>
        ) : (
          <>
            <p className="text-sm text-muted md:col-span-full">
              {linkedLead
                ? `Converted from lead: ${linkedLead.customerName}`
                : "Not linked to a lead."}
            </p>
            <div className="hidden xl:col-span-2 xl:block" />

            <FormField id="businessName" label="Business Name" required error={errors.businessName}>
              <Input id="businessName" placeholder="Business Name" {...register("businessName")} />
            </FormField>
            <FormField id="sellerName" label="Seller Name" required error={errors.sellerName}>
              <Input id="sellerName" placeholder="Seller Name" {...register("sellerName")} />
            </FormField>
            <FormField id="mobileNumber" label="Mobile Number" required error={errors.mobileNumber}>
              <Input id="mobileNumber" inputMode="numeric" maxLength={10} placeholder="Contact Number" {...register("mobileNumber")} />
            </FormField>
            <FormField id="spocName" label="SPOC Name" required error={errors.spocName}>
              <Input id="spocName" placeholder="SPOC Name" {...register("spocName")} />
            </FormField>
            <FormField id="spocMobileNumber" label="SPOC Mobile Number" required error={errors.spocMobileNumber}>
              <Input id="spocMobileNumber" inputMode="numeric" maxLength={10} placeholder="SPOC Mobile Number" {...register("spocMobileNumber")} />
            </FormField>
            <FormField id="email" label="Email Id" required error={errors.email}>
              <Input id="email" value={seller.email} readOnly disabled />
            </FormField>
            <FormField id="state" label="State" required error={errors.state}>
              <Select id="state" {...register("state")}>
                <option value="">{states.isPending ? "Loading states..." : "Select state"}</option>
                {stateNames.map((name) => <option key={name} value={name}>{name}</option>)}
              </Select>
              {states.isError && <p role="alert" className="mt-1 text-xs text-red-600">Couldn't load states.</p>}
            </FormField>
            <FormField id="city" label="City" required error={errors.city}>
              <Input id="city" placeholder="City" {...register("city")} />
            </FormField>
            <FormField id="gstNumber" label="GST Number" required error={errors.gstNumber}>
              <Input id="gstNumber" maxLength={15} placeholder="GST Number" {...register("gstNumber")} />
            </FormField>
            {isAdmin && (
              <FormField id="combinedMonthlySales" label="Combined monthly sales (₹)" error={errors.combinedMonthlySales}>
                <Input id="combinedMonthlySales" type="number" min="0" step="0.01" placeholder="For reference" {...register("combinedMonthlySales")} />
              </FormField>
            )}
            <FormField id="referredBy" label="Referred by">
              <Input id="referredBy" placeholder="Referred by" {...register("referredBy")} />
            </FormField>
            <FormField id="address" label="Address">
              <Input id="address" placeholder="Address" {...register("address")} />
            </FormField>
            <FormField id="logo" label="Upload Business Logo">
              <div className="flex items-center gap-3">
                {!logo && currentLogo && (
                  <img src={currentLogo} alt="Current logo" className="size-12 rounded-md border border-line object-contain" />
                )}
                <label className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-field px-4 text-sm text-muted">
                  <Upload size={16} />
                  <span className="truncate">{logo ? logo.name : currentLogo ? "Replace file" : "Choose file"}</span>
                  <input id="logo" type="file" accept="image/*" className="sr-only" disabled={readOnly} onChange={(e) => pickLogo(e.target.files[0])} />
                </label>
              </div>
              {logoError && <p role="alert" className="mt-1 text-xs text-red-600">{logoError}</p>}
            </FormField>
          </>
        )}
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
            disabled={
              isSubmitting ||
              (!isEdit && managerOptionsLoading) ||
              (!isEdit && isAdmin && managerOptions.length === 0) ||
              (!isEdit && !isAdmin && !currentManagerId)
            }
            className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
