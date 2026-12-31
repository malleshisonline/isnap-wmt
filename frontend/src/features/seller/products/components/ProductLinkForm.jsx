import { zodResolver } from "@hookform/resolvers/zod";
import { Images, Info, Link2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { FormField, Input } from "../../../../components/ui/FormField";
import { errorMessage } from "../../../../lib/errorMessage";
import { toast } from "../../../../lib/toast";
import { useSubmitLink } from "../hooks/useProducts";
import { NOTE_MAX, productLinkSchema } from "../schemas/productSchema";
import { submitButton } from "../schemas/styles";
import SubmitCard from "./SubmitCard";

export default function ProductLinkForm() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(productLinkSchema),
    defaultValues: { url: "", note: "" },
  });
  const { mutate, isPending, error } = useSubmitLink();
  const submit = (values) =>
    mutate(values, { onSuccess: () => { toast.success("Image link sent."); reset(); } });

  return (
    <SubmitCard icon={Images} iconStyle="bg-blue-50 text-blue-700" title="Product images" description="A Google Drive folder with your product photos.">
      <form noValidate onSubmit={handleSubmit(submit)} className="flex flex-1 flex-col gap-4">
        <FormField id="drive-url" label="Google Drive link" required error={errors.url}>
          <Input id="drive-url" type="url" inputMode="url" placeholder="https://drive.google.com/drive/folders/..." {...register("url")} />
        </FormField>
        <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          In Google Drive, set sharing to "Anyone with the link can view" so our team can open it.
        </p>
        <FormField id="link-note" label="Note (optional)" error={errors.note}>
          <Input id="link-note" maxLength={NOTE_MAX} placeholder="e.g. Folder names match the product codes" {...register("note")} />
        </FormField>
        {error && <p role="alert" className="text-xs text-red-600">{errorMessage(error, "Couldn't send the link.")}</p>}
        <button type="submit" disabled={isPending} className={submitButton}>
          <Link2 size={18} aria-hidden="true" /> {isPending ? "Sending..." : "Send image link"}
        </button>
      </form>
    </SubmitCard>
  );
}
