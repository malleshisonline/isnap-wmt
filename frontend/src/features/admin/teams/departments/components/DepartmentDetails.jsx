import { Building2, Users } from "lucide-react";

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

function PersonRow({ person, label }) {
  const name = person.user?.name ?? person.fullName ?? "Unnamed employee";
  const email = person.user?.email ?? person.email;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-green-50 text-sm font-semibold text-[#268b1a]"
      >
        {initials(name) || "?"}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{name}</p>
        {email && <p className="mt-0.5 truncate text-xs text-muted">{email}</p>}
      </div>
      {label && (
        <span className="rounded-full bg-field px-3 py-1 text-xs font-medium text-muted">
          {label}
        </span>
      )}
    </li>
  );
}

export default function DepartmentDetails({ department, onClose }) {
  const manager = department.manager;
  const managerId = department.managerId ?? manager?.id;
  const members = (department.employees ?? []).filter((employee) => employee.id !== managerId);

  return (
    <div className="flex min-h-full flex-col gap-6">
      <section className="rounded-xl border border-line bg-gradient-to-br from-green-50 to-white p-5">
        <div className="flex items-start gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#2fb81b] text-white">
            <Building2 size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#268b1a]">
              Department
            </p>
            <h2 className="mt-1 break-words text-xl font-semibold text-ink">
              {department.name}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {department.description || "No description provided."}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line p-4">
        <div className="mb-3 flex items-center gap-2">
          <Building2 size={17} className="text-muted" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-ink">Department manager</h3>
        </div>
        {manager ? (
          <ul className="divide-y divide-line rounded-lg border border-line">
            <PersonRow person={manager} label="Manager" />
          </ul>
        ) : (
          <p className="rounded-lg bg-field/60 p-4 text-sm text-muted">
            No manager assigned.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-line p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users size={17} className="text-muted" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink">Team members</h3>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">
            {members.length}
          </span>
        </div>
        {members.length ? (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {members.map((employee) => (
              <PersonRow key={employee.id} person={employee} label={employee.designation} />
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-field/60 p-4 text-sm text-muted">
            No team members assigned.
          </p>
        )}
      </section>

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
