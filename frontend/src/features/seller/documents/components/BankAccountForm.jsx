import { Save } from "lucide-react";
import { FormField, Input } from "../../../../components/ui/FormField";

const FIELDS = [
  ["holderName", "Account holder name", { maxLength: 120, placeholder: "Enter account holder name" }],
  ["ifsc", "IFSC", { maxLength: 11, placeholder: "Enter IFSC code" }],
  ["accountNumber", "Account number", { inputMode: "numeric", maxLength: 18, placeholder: "Enter account number" }],
  ["confirmAccountNumber", "Confirm account number", { inputMode: "numeric", maxLength: 18, placeholder: "Re-enter account number" }],
];

/** form: useForm() of the page, so the bottom buttons can save it too. */
export default function BankAccountForm({ form, account, editing, onEdit, onCancel, onSubmit, disabled, error }) {
  const { register, handleSubmit, formState: { errors } } = form;

  if (account && !editing) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-ink [overflow-wrap:anywhere]">
          <b>{account.holderName}</b><br />Account ending {account.accountLast4}<br />IFSC {account.ifsc}
        </p>
        <button type="button" onClick={onEdit} disabled={disabled} className="h-11 cursor-pointer rounded-md border border-line px-5 text-ink">
          Change bank details
        </button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 @lg:grid-cols-2">
        {FIELDS.map(([name, label, props]) => (
          <FormField key={name} id={name} label={label} required error={errors[name]}>
            <Input id={name} autoComplete="off" aria-invalid={!!errors[name]} {...props} {...register(name)} />
          </FormField>
        ))}
      </div>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={disabled} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-[#14461a] px-5 text-sm font-semibold text-white hover:bg-[#103b16] disabled:opacity-60">
          <Save size={16} aria-hidden="true" /> Save bank details
        </button>
        {account && (
          <button type="button" onClick={onCancel} disabled={disabled} className="h-11 cursor-pointer rounded-md border border-line px-5 text-sm text-ink">Cancel</button>
        )}
      </div>
    </form>
  );
}
