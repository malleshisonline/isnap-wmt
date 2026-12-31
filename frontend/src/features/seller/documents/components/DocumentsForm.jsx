import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Save } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { FormField, Select } from "../../../../components/ui/FormField";
import { errorMessage } from "../../../../lib/errorMessage";
import { toast } from "../../../../lib/toast";
import { useSaveDocuments } from "../hooks/useDocuments";
import { DOCUMENT_CARDS } from "../schemas/documentCards";
import { bankAccountSchema } from "../schemas/documentSchema";
import BankAccountForm from "./BankAccountForm";
import DocumentCard from "./DocumentCard";
import DocumentUpload from "./DocumentUpload";

const EMPTY_BANK = { holderName: "", accountNumber: "", confirmAccountNumber: "", ifsc: "" };
const twoColumns = "grid items-center gap-4 @2xl:grid-cols-2";

export default function DocumentsForm({ data }) {
  const navigate = useNavigate();
  const save = useSaveDocuments();
  const [files, setFiles] = useState({}); // chosen but not saved yet, by document type
  const [kinds, setKinds] = useState({});
  const [errors, setErrors] = useState({});
  const [editingBank, setEditingBank] = useState(false);
  const bankForm = useForm({ resolver: zodResolver(bankAccountSchema), defaultValues: EMPTY_BANK });
  const bankTyped = bankForm.formState.isDirty;
  const chosen = data.items.filter((item) => files[item.type]);
  const busy = save.isPending;

  const clearError = (key) => setErrors((all) => ({ ...all, [key]: undefined }));
  const setFile = (type, file) => { setFiles((all) => ({ ...all, [type]: file })); clearError(type); };
  const closeBank = () => { bankForm.reset(EMPTY_BANK); setEditingBank(false); clearError("BANK_DETAILS"); };

  // Returns true when everything that was sent is saved
  const send = async (input) => {
    const { saved, errors: failed } = await save.mutateAsync(input);
    setFiles((all) => Object.fromEntries(Object.entries(all).filter(([type]) => !saved.includes(type))));
    setKinds((all) => Object.fromEntries(Object.entries(all).filter(([type]) => !saved.includes(type))));
    if (saved.includes("BANK_DETAILS")) closeBank();
    setErrors(Object.fromEntries(Object.entries(failed).map(([key, error]) => [key, errorMessage(error, "Couldn't save this.")])));
    if (Object.keys(failed).length) {
      toast.error("Some items could not be saved. Check the messages on the page.");
      return false;
    }
    toast.success("Saved.");
    return true;
  };

  const saveAll = async () => {
    const missingKind = chosen.filter((item) => item.kinds.length && !kinds[item.type]);
    setErrors(Object.fromEntries(missingKind.map((item) => [item.type, "Choose which proof this is."])));
    const bankOk = !bankTyped || (await bankForm.trigger(undefined, { shouldFocus: true }));
    if (missingKind.length || !bankOk) {
      toast.error("Some details are missing. Check the messages on the page.");
      return false;
    }
    if (!chosen.length && !bankTyped) return true;
    return send({
      bank: bankTyped ? bankAccountSchema.parse(bankForm.getValues()) : undefined,
      files: chosen.map(({ type }) => ({ type, file: files[type], proofKind: kinds[type] })),
    });
  };

  const uploadOf = (item) => (
    <DocumentUpload item={item} file={files[item.type]} error={errors[item.type]} disabled={busy} onChange={(file) => setFile(item.type, file)} />
  );

  const contentOf = (item, card) => {
    if (item.type === "BANK_PROOF") {
      return (
        <div className="grid gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <BankAccountForm
            form={bankForm}
            account={data.bankAccount}
            editing={editingBank}
            onEdit={() => setEditingBank(true)}
            onCancel={closeBank}
            onSubmit={(bank) => send({ bank })}
            disabled={busy}
            error={errors.BANK_DETAILS}
          />
          <div className="min-w-0 @2xl:border-l @2xl:border-line @2xl:pl-5">
            <h3 className="mb-2 text-sm font-semibold text-ink">{item.label}</h3>
            {uploadOf(item)}
          </div>
        </div>
      );
    }
    if (item.kinds.length) {
      // For a saved document the proof is asked again only when its file is being replaced
      const askKind = !item.uploadedAt || files[item.type];
      return (
        <div className={askKind ? twoColumns : ""}>
          {askKind && (
            <FormField id={`${item.type}-kind`} label="Which proof is it?" required>
              <Select id={`${item.type}-kind`} value={kinds[item.type] ?? ""} disabled={busy} onChange={(e) => { const { value } = e.target; setKinds((all) => ({ ...all, [item.type]: value })); clearError(item.type); }}>
                <option value="">Select</option>
                {item.kinds.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </FormField>
          )}
          {uploadOf(item)}
        </div>
      );
    }
    const number = data.details[card.numberKey];
    return (
      <div className={item.uploadedAt ? "space-y-2" : twoColumns}>
        {number && (
          <div>
            <p className="text-sm text-muted">{card.numberLabel}</p>
            <p className="break-all font-semibold text-ink">{number}</p>
          </div>
        )}
        {uploadOf(item)}
      </div>
    );
  };

  return (
    <>
      {data.items.map((item) => {
        const card = DOCUMENT_CARDS[item.type];
        return (
          <DocumentCard key={item.type} type={item.type} icon={card.icon} title={card.title ?? item.label} hint={card.hint} complete={item.complete}>
            {contentOf(item, card)}
          </DocumentCard>
        );
      })}

      {/* Stays at the bottom of the screen; the negative margins cancel the page padding */}
      <div className="sticky -bottom-3 z-[5] -mx-3 -mb-3 flex justify-between gap-3 border-t border-line bg-surface px-3 py-3">
        <button type="button" onClick={saveAll} disabled={busy || (!chosen.length && !bankTyped)} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-[#14461a] px-3 text-sm font-semibold text-[#14461a] disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 dark:border-green-500 dark:text-green-400">
          <Save size={16} aria-hidden="true" /> {busy ? "Saving..." : "Save progress"}
        </button>
        <button type="button" onClick={async () => { if (await saveAll()) navigate("/seller/dashboard"); }} disabled={busy} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-[#14461a] px-3 text-sm font-semibold text-white hover:bg-[#103b16] disabled:opacity-60 sm:px-6">
          Save and continue <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
