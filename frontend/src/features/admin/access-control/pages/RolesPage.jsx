import { CirclePlus, Lock, Power, SquarePen, Trash2 } from "lucide-react";
import { useState } from "react";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../lib/errorMessage";
import { ErrorBanner, iconButton, Notice, Panel, TableRows, td, th } from "../components/Feedback";
import RoleDrawer from "../components/RoleDrawer";
import { useDeleteRole, useRoles, useUpdateRole } from "../hooks/useAccess";
import { accountTypeLabel } from "../schemas/accessSchemas";

const HEADERS = ["S.no", "Role", "Account Type", "Users", "Permissions", "Status", "Action"];

export default function RolesPage() {
  const { data: roles = [], isPending, error } = useRoles();
  const remove = useDeleteRole();
  const update = useUpdateRole();
  const [drawer, setDrawer] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const toggleStatus = (role) => {
    setActionError("");
    const status = role.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    update.mutate(
      { id: role.id, payload: { status } },
      {
        onSuccess: () => setNotice(`${role.name} is now ${status === "ACTIVE" ? "active" : "inactive"}.`),
        onError: (e) => setActionError(errorMessage(e, "Couldn't change the role status.")),
      },
    );
  };

  const deleteBlockedReason = (role) => {
    if (role.isSystem) return "System roles can't be deleted";
    if (role.userCount > 0) return `Assigned to ${role.userCount} user(s). Reassign them first.`;
    return null;
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Roles" actionLabel="Add Role" actionOnClick={() => setDrawer({})} actionIcon={CirclePlus} />

      <Notice message={notice} onDismiss={() => setNotice("")} />
      <ErrorBanner message={(error && errorMessage(error, "Couldn't load roles.")) || actionError} />

      <Panel
        title="Roles and access"
        subtitle="Each user gets one role. Users without a custom role use the default role of their account type."
        badge={`${roles.length} roles`}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="bg-thead">
              <tr>{HEADERS.map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              <TableRows loading={isPending} empty={!roles.length} colSpan={HEADERS.length} emptyText="No roles found.">
                {roles.map((role, i) => {
                  const isAdmin = role.accountType === "ADMIN";
                  const blocked = deleteBlockedReason(role);
                  return (
                    <tr key={role.id} className="border-t border-line transition-colors hover:bg-field/50">
                      <td className={td}>{i + 1}</td>
                      <td className={`${td} text-ink`}>
                        <span className="inline-flex items-center gap-2">
                          {role.isSystem && <Lock size={14} aria-label="System role" />}
                          {role.name}
                        </span>
                        {role.description && <span className="mx-auto block max-w-56 truncate text-xs text-muted" title={role.description}>{role.description}</span>}
                      </td>
                      <td className={td}>{accountTypeLabel(role.accountType)}</td>
                      <td className={td}>{role.userCount}</td>
                      <td className={td}>{isAdmin ? "All" : role.permissionCount}</td>
                      <td className={td}>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${role.status === "ACTIVE" ? "bg-green-50 text-[#268b1a]" : "bg-gray-100 text-gray-500"}`}>
                          {role.status === "ACTIVE" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-center gap-2">
                          <button aria-label={`${isAdmin ? "View" : "Edit"} ${role.name}`} onClick={() => setDrawer({ roleId: role.id })} className={`${iconButton} bg-orange-50 text-orange-500`}>
                            <SquarePen size={16} />
                          </button>
                          {!role.isSystem && (
                            <button
                              aria-label={`${role.status === "ACTIVE" ? "Deactivate" : "Activate"} ${role.name}`}
                              title={role.status === "ACTIVE" ? "Deactivate" : "Activate"}
                              disabled={update.isPending}
                              onClick={() => toggleStatus(role)}
                              className={`${iconButton} bg-field text-ink`}
                            >
                              <Power size={16} />
                            </button>
                          )}
                          {!isAdmin && (
                            <button
                              aria-label={`Delete ${role.name}`}
                              title={blocked ?? "Delete"}
                              disabled={!!blocked}
                              onClick={() => { remove.reset(); setDeleting(role); }}
                              className={`${iconButton} bg-red-50 text-red-500`}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </TableRows>
            </tbody>
          </table>
        </div>
      </Panel>

      {deleting && (
        <ConfirmDialog
          title="Delete this role?"
          description={`${deleting.name} will be deleted. This can't be undone.`}
          confirmLabel="Delete"
          pendingLabel="Deleting..."
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={() =>
            remove.mutate(deleting.id, {
              onSuccess: () => {
                setDeleting(null);
                setNotice("Role deleted.");
              },
            })
          }
          onCancel={() => setDeleting(null)}
        />
      )}

      {drawer && (
        <RoleDrawer
          key={drawer.roleId ?? "new"}
          roleId={drawer.roleId}
          onClose={() => setDrawer(null)}
          onSaved={(message) => {
            setDrawer(null);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
}
