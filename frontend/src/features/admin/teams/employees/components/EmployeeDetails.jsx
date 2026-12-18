import { ACCOUNT_STATUSES } from "../schemas/employeesSchema";

function Item({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-ink">{children || "-"}</dd>
    </div>
  );
}

export default function EmployeeDetails({ employee: e, onClose }) {
  const status = ACCOUNT_STATUSES[e.accountStatus];
  const proofIsImage = e.addressProofUrl?.startsWith("data:image");

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-4">
        {e.profilePhotoUrl ? (
          <img src={e.profilePhotoUrl} alt={`${e.fullName}`} className="size-20 rounded-full border border-line object-cover" />
        ) : (
          <div aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-field text-2xl font-semibold text-muted">
            {(e.fullName || "?").charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <h2 className="text-xl font-semibold text-ink">{e.fullName}</h2>
          <p className="text-sm text-muted">{e.designation}{e.departmentName ? ` · ${e.departmentName}` : ""}</p>
          {status && <span className={`mt-2 inline-block rounded px-3 py-1 text-xs ${status.className}`}>{status.label}</span>}
        </div>
      </div>

      <dl className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        <Item label="Employee ID">{e.employeeId}</Item>
        <Item label="Gender">{e.gender}</Item>
        <Item label="Email Id">{e.email}</Item>
        <Item label="Mobile Number">{e.mobileNumber}</Item>
        <Item label="Designation">{e.designation}</Item>
        <Item label="Department">{e.departmentName}</Item>
        <Item label="Address Proof Type">{e.addressProofType}</Item>
        <div className="sm:col-span-2">
          <Item label="Address Proof">
            {e.addressProofUrl &&
              (proofIsImage ? (
                <img src={e.addressProofUrl} alt="Address proof" className="mt-1 max-h-48 rounded border border-line" />
              ) : (
                <a href={e.addressProofUrl} target="_blank" rel="noopener noreferrer" className="text-[#3fa535] underline">View document</a>
              ))}
          </Item>
        </div>
      </dl>

      <div className="mt-auto flex justify-end pt-10">
        <button onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">Close</button>
      </div>
    </div>
  );
}