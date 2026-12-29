import { FormField, Input } from "../../../../components/ui/FormField";

// Name and acceptance, needed for both ways of signing
export default function SignerFields({ register, errors }) {
  return (
    <>
      <FormField id="signerName" label="Your full name" required error={errors.signerName} className="max-w-xl">
        <Input id="signerName" autoComplete="name" {...register("signerName")} />
      </FormField>

      <div>
        <label className="flex max-w-xl items-start gap-3 text-sm leading-6 text-ink">
          <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[#14461a]" {...register("accepted")} />
          I have read the agreement and I am authorised to accept it for my business.
        </label>
        {errors.accepted && <p role="alert" className="mt-1 text-sm text-red-600">{errors.accepted.message}</p>}
      </div>
    </>
  );
}
