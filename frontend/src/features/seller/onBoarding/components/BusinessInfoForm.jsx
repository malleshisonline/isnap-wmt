import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField, Input, Textarea } from "../../../../components/ui/FormField";
import { onboardingErrorMessage, useSaveDraft, useSubmitBusiness } from "../hooks/useBusinessInfo";
import { businessInfoSchema, profileToForm, toDraftPayload } from "../schemas/businessInfoSchema";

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
  const { register, handleSubmit, getValues, formState: { errors } } = useForm({
    resolver: zodResolver(businessInfoSchema),
    defaultValues: profileToForm(profile),
  });
  const draft = useSaveDraft();
  const submit = useSubmitBusiness();
  const busy = draft.isPending || submit.isPending;
  const error = submit.error || draft.error;

  const saveDraft = () => {
    submit.reset();
    draft.mutate(toDraftPayload(getValues()));
  };
  const onSubmit = (values) => {
    draft.reset();
    submit.mutate(values);
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {SECTIONS.map(([title, fields]) => (
        <fieldset key={title} disabled={submit.isPending} className="rounded-xl border border-line bg-surface p-5 shadow-sm">
          <legend className="sr-only">{title}</legend>
          <h2 className="mb-4 text-base font-semibold text-ink">{title}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {fields.map(([name, label, { wide, ...props } = {}]) => (
              <FormField key={name} id={name} label={label} required error={errors[name]} className={wide ? "md:col-span-full" : undefined}>
                {wide
                  ? <Textarea id={name} {...props} {...register(name)} />
                  : <Input id={name} {...props} {...register(name)} />}
              </FormField>
            ))}
          </div>
        </fieldset>
      ))}

      {error && <p role="alert" className="text-sm text-red-600">{onboardingErrorMessage(error)}</p>}
      {draft.isSuccess && <p role="status" className="text-sm text-green-700">Draft saved.</p>}

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={saveDraft} disabled={busy} className="h-12 cursor-pointer rounded-md border border-line bg-surface px-6 text-sm text-ink disabled:opacity-60">
          {draft.isPending ? "Saving..." : "Save draft"}
        </button>
        <button type="submit" disabled={busy} className="h-12 cursor-pointer rounded-md bg-[#268b1a] px-8 text-sm font-semibold text-white disabled:opacity-60">
          {submit.isPending ? "Submitting..." : "Submit and continue"}
        </button>
      </div>
    </form>
  );
}
