import { CirclePlus, Lock, SquarePen, Trash2 } from "lucide-react";
import { useState } from "react";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import PageHeader from "../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../lib/errorMessage";
import { ErrorBanner, iconButton, Notice, Panel, TableRows, td, th } from "../components/Feedback";
import PermissionDrawer from "../components/PermissionDrawer";
import { useDeletePermission, usePermissionGroups } from "../hooks/useAccess";

const HEADERS = ["Key", "Label", "Description", "Roles", "Action"];

export default function PermissionsPage() {
  const { data: groups = [], isPending, error } = usePermissionGroups();
  const remove = useDeletePermission();
  const [drawer, setDrawer] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");

  const total = groups.reduce((n, g) => n + g.permissions.length, 0);

  const deleteBlockedReason = (p) => {
    if (p.isSystem) return "Used by the code, can't be deleted";
    if (p.roleCount > 0) return `Given to ${p.roleCount} role(s). Remove it from them first.`;
    return null;
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Permissions" actionLabel="Add Permission" actionOnClick={() => setDrawer({})} actionIcon={CirclePlus} />

      <Notice message={notice} onDismiss={() => setNotice("")} />
      <ErrorBanner message={error && errorMessage(error, "Couldn't load permissions.")} />

      <Panel title="Permission list" subtitle="Grouped by module. Locked permissions come from the code." badge={`${total} permissions`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-thead">
              <tr>{HEADERS.map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr>
            </thead>
            {(isPending || !groups.length) && (
              <tbody>
                <TableRows loading={isPending} empty colSpan={HEADERS.length} emptyText="No permissions found." />
              </tbody>
            )}
            {!isPending && groups.map(({ module, permissions }) => (
                <tbody key={module}>
                  <tr className="border-t border-line bg-field/60">
                    <td colSpan={HEADERS.length} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink">
                      {module.replaceAll("-", " ")}
                    </td>
                  </tr>
                  {permissions.map((p) => {
                    const blocked = deleteBlockedReason(p);
                    return (
                      <tr key={p.id} className="border-t border-line transition-colors hover:bg-field/50">
                        <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                          <span className="inline-flex items-center gap-2">
                            {p.isSystem && <Lock size={12} aria-label="System permission" />}
                            {p.key}
                          </span>
                        </td>
                        <td className={`${td} text-ink`}>{p.label}</td>
                        <td className={`${td} max-w-64 truncate`} title={p.description ?? ""}>{p.description ?? "-"}</td>
                        <td className={td}>{p.roleCount}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-center gap-2">
                            <button aria-label={`Edit ${p.key}`} onClick={() => setDrawer({ permission: p })} className={`${iconButton} bg-orange-50 text-orange-500`}>
                              <SquarePen size={16} />
                            </button>
                            <button
                              aria-label={`Delete ${p.key}`}
                              title={blocked ?? "Delete"}
                              disabled={!!blocked}
                              onClick={() => { remove.reset(); setDeleting(p); }}
                              className={`${iconButton} bg-red-50 text-red-500`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
          </table>
        </div>
      </Panel>

      {deleting && (
        <ConfirmDialog
          title="Delete this permission?"
          description={`${deleting.key} will be deleted. This can't be undone.`}
          confirmLabel="Delete"
          pendingLabel="Deleting..."
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={() =>
            remove.mutate(deleting.id, {
              onSuccess: () => {
                setDeleting(null);
                setNotice("Permission deleted.");
              },
            })
          }
          onCancel={() => setDeleting(null)}
        />
      )}

      {drawer && (
        <PermissionDrawer
          key={drawer.permission?.id ?? "new"}
          permission={drawer.permission}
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
