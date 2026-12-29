import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormField,Input,Select } from "../../../../../components/ui/FormField";
import FilePicker from "../../../../../components/ui/FilePicker";
import { CATEGORY_STATUSES, CSV_MAX_MB, categorySchema } from "../schemas/categorySchema";
import { toastFormErrors } from "../../../../../lib/toast";

export default function CategoryForm({
  defaultValues,
  category, // edit only
  isSubmitting,
  submitLabel,
  serverError,
  onSubmit,
  onCancel,
}) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues,
  });
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");

  const submit = (values) => {
    // A new category needs a sample CSV. When editing, the current one is kept.
    if (!file && !category?.csvUrl) return setFileError("Choose the sample CSV file.");
    setFileError("");
    onSubmit(values, file);
  };

  return (
    <form noValidate onSubmit={handleSubmit(submit, toastFormErrors)} className="flex min-h-full flex-col">
      <div className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2">
        <FormField id="name" label="Category Name" required error={errors.name}>
          <Input id="name" placeholder="Category Name" {...register("name")} />
        </FormField>
        <FormField id="status" label="Category Status" required error={errors.status}>
          <Select id="status" {...register("status")}>
            {CATEGORY_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </FormField>
        <div className="md:col-span-2">
          <FilePicker
            id="sampleCsv"
            label="Sample CSV File"
            required={!category}
            accept=".csv,text/csv"
            allowedLabel="a CSV file"
            maxMb={CSV_MAX_MB}
            file={file}
            onChange={(f) => { setFile(f); setFileError(""); }}
            currentUrl={category?.csvUrl}
            error={fileError}
          />
        </div>
      </div>

      {serverError && <p role="alert" className="mt-4 text-sm text-red-600">{serverError}</p>}

      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button type="button" onClick={onCancel} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60">
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}