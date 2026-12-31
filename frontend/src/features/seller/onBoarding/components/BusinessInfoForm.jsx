import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormField, Input, Select, Textarea } from "../../../../components/ui/FormField";
import { uploadFile } from "../../../admin/teams/employees/api/uploadApi";
import { onboardingClient } from "../api/onboardingClient";
import { onboardingErrorMessage, onboardingMeta, useSaveDraft, useStateOptions, useSubmitBusiness } from "../hooks/useBusinessInfo";
import { businessInfoSchema, profileToForm, toDraftPayload } from "../schemas/businessInfoSchema";
import { toast, toastFormErrors } from "../../../../lib/toast";

const LOGO_UPLOAD_PATH = "/seller-portal/onboarding/uploads";
const LOGO_UPLOAD_TYPE = "business-logo";

const SECTIONS = [
  ["Business", [
    ["businessName", "Business name"],
    ["businessType", "Business type", { placeholder: "e.g. Proprietorship" }],
    ["panNumber", "PAN", { maxLength: 10, placeholder: "ABCDE1234F" }],
    ["gstNumber", "GSTIN", { maxLength: 15 }],
  ]],
  ["Contact person", [
    ["spocName", "Name", { autoComplete: "name" }],
    ["spocMobileNumber", "Mobile number", { type: "tel", inputMode: "numeric", maxLength: 10 }],
  ]],
  ["Address", [
    ["address", "Address", { wide: true }],
    ["city", "City"],
    ["state", "State"],
    ["pincode", "Pincode", { inputMode: "numeric", maxLength: 6 }],
  ]],
];

export default function BusinessInfoForm({ profile }) {
  const { control, register, handleSubmit, getValues, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(businessInfoSchema),
    defaultValues: profileToForm(profile),
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoFileError, setLogoFileError] = useState("");
  const logoInput = useRef(null);
  const businessLogoUrl = useWatch({ control, name: "businessLogoUrl" });
  const states = useStateOptions();
  // Until the list loads, keep showing the state saved in the draft
  const stateNames = states.data?.map(({ name }) => name) ?? (profile?.state ? [profile.state] : []);
  const draft = useSaveDraft();
  const submit = useSubmitBusiness();
  const logoUpload = useMutation({
    mutationFn: (file) => uploadFile(file, LOGO_UPLOAD_TYPE, LOGO_UPLOAD_PATH, onboardingClient),
    meta: onboardingMeta,
    onSuccess: (response) => {
      setValue("businessLogoUrl", response.data.url, { shouldDirty: true, shouldValidate: true });
      setValue("businessLogoPublicId", response.data.publicId, { shouldDirty: true, shouldValidate: true });
      toast.success("Logo uploaded.");
      setLogoFile(null);
      setLogoFileError("");
      if (logoInput.current) logoInput.current.value = "";
    },
  });
  const busy = draft.isPending || submit.isPending || logoUpload.isPending;
  const error = submit.error || draft.error;
  const logoError = logoFileError || (logoUpload.error && onboardingErrorMessage(logoUpload.error));

  // A saved state that is no longer active must be chosen again
  useEffect(() => {
    if (!states.data) return;
    const current = getValues("state").trim().toLowerCase();
    setValue("state", states.data.find(({ name }) => name.toLowerCase() === current)?.name ?? "");
  }, [states.data, getValues, setValue]);

  const saveDraft = () => {
    submit.reset();
    draft.mutate(toDraftPayload(getValues()), { onSuccess: () => toast.success("Draft saved.") });
  };
  const onSubmit = (values) => {
    draft.reset();
    submit.mutate(values, { onSuccess: () => toast.success("Business details submitted.") });
  };
  const onLogoChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    logoUpload.reset();
    setLogoFileError("");
    if (!file) {
      setLogoFile(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setLogoFile(null);
      setLogoFileError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoFile(null);
      setLogoFileError("The logo must be 2 MB or smaller.");
      return;
    }
    setLogoFile(file);
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="space-y-3">
      {SECTIONS.map(([title, fields]) => (
        <fieldset key={title} disabled={submit.isPending} className="rounded-xl border border-line bg-surface p-4 shadow-sm">
          <legend className="sr-only">{title}</legend>
          <h2 className="mb-3 text-base font-semibold text-ink">{title}</h2>
          <div className="grid gap-x-4 gap-y-3 md:grid-cols-2">
            {fields.map(([name, label, { wide, ...props } = {}]) => (
              <FormField key={name} id={name} label={label} required error={errors[name]} className={wide ? "md:col-span-full" : undefined}>
                {name === "state" ? (
                  <>
                    <Select id={name} style={{ height: "2.5rem" }} {...register(name)}>
                      <option value="">{states.isPending ? "Loading states..." : "Select state"}</option>
                      {stateNames.map((state) => <option key={state} value={state}>{state}</option>)}
                    </Select>
                    {states.isError && (
                      <p role="alert" className="mt-1 text-xs text-red-600">
                        Couldn't load states.{" "}
                        <button type="button" onClick={() => states.refetch()} className="cursor-pointer underline">Try again</button>
                      </p>
                    )}
                  </>
                ) : wide
                  ? <Textarea id={name} style={{ minHeight: "5rem" }} {...props} {...register(name)} />
                  : <Input id={name} style={{ height: "2.5rem" }} {...props} {...register(name)} />}
              </FormField>
            ))}
            {title === "Business" && (
              <FormField
                id="businessLogoFile"
                label="Business logo"
                required
                error={errors.businessLogoUrl ?? errors.businessLogoPublicId}
                className="md:col-span-full"
              >
                <input type="hidden" {...register("businessLogoUrl")} />
                <input type="hidden" {...register("businessLogoPublicId")} />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={logoInput}
                    id="businessLogoFile"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={onLogoChange}
                    disabled={busy}
                    className="min-w-0 flex-1 text-xs text-muted file:mr-2 file:cursor-pointer file:rounded-md file:border-0 file:bg-field file:px-3 file:py-2 file:text-xs file:font-medium file:text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => logoFile && logoUpload.mutate(logoFile)}
                    disabled={!logoFile || busy}
                    className="h-10 cursor-pointer rounded-md bg-[#268b1a] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {logoUpload.isPending ? "Uploading..." : "Upload logo"}
                  </button>
                  {businessLogoUrl && (
                    <img
                      src={businessLogoUrl}
                      alt="Business logo preview"
                      className="size-10 rounded-md border border-line bg-white object-contain p-1"
                    />
                  )}
                </div>
                {logoError && <p role="alert" className="mt-1 text-xs text-red-600">{logoError}</p>}
              </FormField>
            )}
          </div>
        </fieldset>
      ))}

      {error && <p role="alert" className="text-sm text-red-600">{onboardingErrorMessage(error)}</p>}
      {logoFile && !logoUpload.isPending && (
        <p role="status" className="text-right text-sm text-muted">Upload the logo you chose to save or continue.</p>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={saveDraft} disabled={busy || Boolean(logoFile)} className="h-10 cursor-pointer rounded-md border border-line bg-surface px-5 text-sm text-ink disabled:opacity-60">
          {draft.isPending ? "Saving..." : "Save draft"}
        </button>
        <button type="submit" disabled={busy || Boolean(logoFile)} className="h-10 cursor-pointer rounded-md bg-[#268b1a] px-6 text-sm font-semibold text-white disabled:opacity-60">
          {submit.isPending ? "Submitting..." : "Submit and continue"}
        </button>
      </div>
    </form>
  );
}
