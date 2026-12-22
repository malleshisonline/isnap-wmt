import {
  Building2,
  FileText,
  IdCard,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import { ACCOUNT_STATUSES } from "../schemas/employeesSchema";

function DetailCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center gap-2 text-muted">
        <Icon size={16} aria-hidden="true" />
        <dt className="text-xs font-medium uppercase tracking-wide">{label}</dt>
      </div>
      <dd className="mt-2 break-words text-sm font-medium text-ink">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

export default function EmployeeDetails({ employee: e, onClose }) {
  const status = ACCOUNT_STATUSES[e.accountStatus ?? e.status];
  const name = e.fullName || "Employee";
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
  const departmentName = e.departmentName ?? e.department?.name;

  return (
    <div className="flex min-h-full flex-col gap-7">
      <section className="flex flex-col gap-4 rounded-xl border border-line bg-gradient-to-br from-green-50 to-white p-5 sm:flex-row sm:items-center">
        {e.profilePhotoUrl ? (
          <img
            src={e.profilePhotoUrl}
            alt={`${name} profile`}
            className="size-20 shrink-0 rounded-full border-4 border-white object-cover shadow-sm"
          />
        ) : (
          <div
            aria-hidden="true"
            className="grid size-20 shrink-0 place-items-center rounded-full bg-[#2fb81b] text-2xl font-semibold text-white shadow-sm"
          >
            {initials || "?"}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#268b1a]">
            Employee profile
          </p>
          <h2 className="mt-1 truncate text-xl font-semibold text-ink">{name}</h2>
          <p className="mt-1 text-sm text-muted">
            {[e.designation, departmentName].filter(Boolean).join(" · ") || "Team member"}
          </p>
        </div>
        {status && (
          <span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${status.className}`}>
            {status.label}
          </span>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-ink">Employee information</h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          <DetailCard icon={IdCard} label="Employee ID" value={e.employeeId} />
          <DetailCard icon={UserRound} label="Gender" value={e.gender} />
          <DetailCard icon={Mail} label="Email" value={e.email} />
          <DetailCard icon={Phone} label="Mobile number" value={e.mobileNumber} />
          <DetailCard icon={Building2} label="Department" value={departmentName} />
          <DetailCard icon={UserRound} label="Designation" value={e.designation} />
        </dl>
      </section>

      {/* The API sends proof fields to Admin only, so the section is hidden for other roles. */}
      {"hasAddressProof" in e && (
        <section className="rounded-xl border border-line p-4">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-muted" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink">Address proof</h3>
          </div>
          <p className="mt-2 text-sm text-muted">
            {e.addressProofType || "No proof type provided"}
          </p>
          {e.addressProofUrl ? (
            <a
              href={e.addressProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center rounded-md bg-[#2fb81b] px-4 py-2 text-sm font-medium text-white hover:bg-[#279b18]"
            >
              View proof document
            </a>
          ) : (
            <p className="mt-3 text-sm text-muted">No address proof uploaded.</p>
          )}
        </section>
      )}

      <div className="mt-auto flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="h-11 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink"
        >
          Close
        </button>
      </div>
    </div>
  );
}
