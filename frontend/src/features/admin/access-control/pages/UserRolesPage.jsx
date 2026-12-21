import { RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import PageHeader from "../../../../components/ui/PageHeader";
import Pagination from "../../../../components/ui/Pagination";
import { errorMessage } from "../../../../lib/errorMessage";
import { ErrorBanner, Notice, Panel, TableRows, td, th } from "../components/Feedback";
import { useAccessUsers, useAssignUserRole, useRoles } from "../hooks/useAccess";
import { ACCOUNT_TYPES, accountTypeLabel } from "../schemas/accessSchemas";

const LIMIT = 10;
const HEADERS = ["S.no", "Name", "Email", "Account Type", "Department", "Role"];
const control =
  "h-12 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]";

export default function UserRolesPage() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", accountType: "", page: 1 });
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const params = { ...filters, accountType: filters.accountType || undefined, search: filters.search || undefined, limit: LIMIT };
  const users = useAccessUsers(params);
  const roles = useRoles({ status: "ACTIVE" });
  const assign = useAssignUserRole();

  const customRolesByType = useMemo(() => {
    const map = {};
    (roles.data ?? []).filter((r) => !r.isSystem).forEach((r) => {
      (map[r.accountType] ??= []).push(r);
    });
    return map;
  }, [roles.data]);

  const onAssign = (user, appRoleId) => {
    setActionError("");
    assign.mutate(
      { userId: user.id, appRoleId: appRoleId || null },
      {
        onSuccess: () => setNotice(`Role updated for ${user.name}.`),
        onError: (e) => setActionError(errorMessage(e, "Couldn't change the role.")),
      },
    );
  };

  const list = users.data?.users ?? [];

  return (
    <div className="space-y-5">
      <PageHeader title="User Roles" />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ ...filters, search, page: 1 });
        }}
        className="flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <input
          type="search"
          aria-label="Search users"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${control} w-full max-w-lg flex-1`}
        />
        <select
          aria-label="Filter by account type"
          value={filters.accountType}
          onChange={(e) => setFilters({ ...filters, accountType: e.target.value, page: 1 })}
          className={`${control} w-full cursor-pointer sm:w-48`}
        >
          <option value="">All account types</option>
          {ACCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <button type="submit" aria-label="Search" className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg bg-[#3fa535] text-white transition hover:bg-[#368f2d]">
          <Search size={20} />
        </button>
        <button
          type="button"
          aria-label="Reset filters"
          onClick={() => {
            setSearch("");
            setFilters({ search: "", accountType: "", page: 1 });
          }}
          className="grid h-12 w-14 cursor-pointer place-items-center rounded-lg border border-line bg-field text-muted transition hover:bg-gray-100"
        >
          <RefreshCw size={18} />
        </button>
      </form>

      <Notice message={notice} onDismiss={() => setNotice("")} />
      <ErrorBanner
        message={
          (users.error && errorMessage(users.error, "Couldn't load users.")) ||
          (roles.error && errorMessage(roles.error, "Couldn't load roles.")) ||
          actionError
        }
      />

      <Panel
        title="Assign roles"
        subtitle="Only roles made for the user's account type are offered. Admins always have full access and are not listed."
        badge={`${users.data?.pagination?.total ?? 0} users`}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="bg-thead">
              <tr>{HEADERS.map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              <TableRows loading={users.isPending} empty={!list.length} colSpan={HEADERS.length} emptyText="No users found.">
                {list.map((user, i) => (
                  <tr key={user.id} className="border-t border-line transition-colors hover:bg-field/50">
                    <td className={td}>{(filters.page - 1) * LIMIT + i + 1}</td>
                    <td className={`${td} text-ink`}>{user.name}</td>
                    <td className={td}>{user.email}</td>
                    <td className={td}>{accountTypeLabel(user.accountType)}</td>
                    <td className={td}>{user.department?.name ?? "-"}</td>
                    <td className="px-4 py-3 text-center">
                      <select
                        aria-label={`Role for ${user.name}`}
                        value={user.appRole?.id ?? ""}
                        disabled={assign.isPending || roles.isPending}
                        onChange={(e) => onAssign(user, e.target.value)}
                        className="h-10 w-full min-w-44 cursor-pointer rounded-md border border-line bg-field px-3 text-sm text-ink"
                      >
                        <option value="">Default ({accountTypeLabel(user.accountType)})</option>
                        {(customRolesByType[user.accountType] ?? []).map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                        {user.appRole && user.appRole.status !== "ACTIVE" && (
                          <option value={user.appRole.id}>{user.appRole.name} (inactive)</option>
                        )}
                      </select>
                    </td>
                  </tr>
                ))}
              </TableRows>
            </tbody>
          </table>
        </div>
        <Pagination
          page={filters.page}
          totalPages={users.data?.pagination?.totalPages ?? 1}
          onChange={(page) => setFilters({ ...filters, page })}
        />
      </Panel>
    </div>
  );
}
