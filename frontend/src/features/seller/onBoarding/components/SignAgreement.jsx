import { useState } from "react";
import SignAgreementForm from "./SignAgreementForm";
import UploadSignedForm from "./UploadSignedForm";

const METHODS = [
  ["OTP", "Sign online", "Confirm with a code sent to your email"],
  ["UPLOAD", "Sign on paper", "Print, sign, scan and upload a PDF"],
];

export default function SignAgreement({ agreement, download, onReload }) {
  const [method, setMethod] = useState("OTP");
  const Form = method === "OTP" ? SignAgreementForm : UploadSignedForm;

  return (
    <section aria-labelledby="sign-title" className="mx-auto w-full max-w-3xl space-y-6 rounded-xl border border-line bg-surface p-5 shadow-sm sm:p-7">
      <h2 id="sign-title" className="text-xl font-semibold text-ink">Sign the agreement</h2>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">How do you want to sign?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {METHODS.map(([value, title, detail]) => (
            <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm text-ink ${method === value ? "border-[#268b1a] bg-green-50 dark:bg-green-950/40" : "border-line"}`}>
              <input type="radio" name="signMethod" checked={method === value} onChange={() => setMethod(value)} className="mt-0.5 size-4 shrink-0 accent-[#268b1a]" />
              <span><b className="block">{title}</b><span className="text-muted">{detail}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <Form agreement={agreement} download={download} onReload={onReload} />
    </section>
  );
}
