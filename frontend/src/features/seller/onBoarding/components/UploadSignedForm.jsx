import { zodResolver } from "@hookform/resolvers/zod";
import { Download } from "lucide-react";
import { useForm } from "react-hook-form";
import { FormField } from "../../../../components/ui/FormField";
import { useUploadSignedAgreement } from "../hooks/useAgreement";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { uploadFormSchema } from "../schemas/agreementSchema";
import SignerFields from "./SignerFields";
import { toastFormErrors } from "../../../../lib/toast";

export default function UploadSignedForm({ agreement, download, onReload }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(uploadFormSchema),
    defaultValues: { signerName: "", accepted: false },
  });
  const upload = useUploadSignedAgreement();

  const onSubmit = ({ signerName, accepted, file }) =>
    upload.mutate({ agreementId: agreement.id, contentHash: agreement.contentHash, signerName, accepted, file: file[0] });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, toastFormErrors)} className="space-y-6">
      <div className="space-y-3 text-sm text-ink">
        <ol className="list-decimal space-y-1 pl-5">
          <li>Download and print the agreement.</li>
          <li>Sign and date the signature section on the last page.</li>
          <li>Scan all pages into one PDF and upload it here.</li>
        </ol>
        <button type="button" onClick={() => download.mutate()} disabled={download.isPending} className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-[#268b1a] px-4 font-semibold text-[#1f6b1f] disabled:opacity-60 dark:text-green-400">
          <Download size={16} /> {download.isPending ? "Downloading..." : "Download agreement"}
        </button>
        <p className="text-muted">If you change your services, download the agreement again before you sign.</p>
      </div>

      <SignerFields register={register} errors={errors} />

      <FormField id="signedFile" label="Signed agreement (PDF, up to 10 MB)" required error={errors.file} className="max-w-xl">
        <input
          id="signedFile"
          type="file"
          accept="application/pdf,.pdf"
          className="block w-full rounded-md border border-line bg-field p-2 text-sm text-ink file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-surface file:px-3 file:py-2 file:text-ink"
          {...register("file")}
        />
      </FormField>

      {upload.error && (
        <p role="alert" className="text-sm text-red-600">
          {onboardingErrorMessage(upload.error)}
          {upload.error.response?.status === 409 && (
            <button type="button" onClick={onReload} className="ml-2 cursor-pointer underline">Reload agreement</button>
          )}
        </p>
      )}

      <div className="flex justify-end border-t border-line pt-4">
        <button type="submit" disabled={upload.isPending} className="h-12 w-full cursor-pointer rounded-lg bg-[#14461a] px-6 font-semibold text-white transition-colors hover:bg-[#103b16] disabled:cursor-default disabled:opacity-60 sm:w-auto">
          {upload.isPending ? "Uploading..." : "Upload and continue to payment"}
        </button>
      </div>
    </form>
  );
}
