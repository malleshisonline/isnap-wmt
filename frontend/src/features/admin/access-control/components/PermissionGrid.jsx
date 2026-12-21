import { SCOPES } from "../schemas/accessSchemas";

// grants: { [permissionKey]: scope }
export default function PermissionGrid({ groups, grants, onChange, readOnly = false, showScope = true }) {
  const toggle = (key, checked) => {
    const next = { ...grants };
    if (checked) next[key] = next[key] ?? "OWN";
    else delete next[key];
    onChange(next);
  };

  const toggleModule = (permissions, checked) => {
    const next = { ...grants };
    permissions.forEach(({ key }) => {
      if (checked) next[key] = next[key] ?? "OWN";
      else delete next[key];
    });
    onChange(next);
  };

  if (!groups?.length) return <p className="text-sm text-muted">No permissions defined yet.</p>;

  return (
    <div className="divide-y divide-line rounded-lg border border-line">
      {groups.map(({ module, permissions }) => {
        const allOn = permissions.every((p) => grants[p.key]);
        return (
          <div key={module} className="p-4">
            <label className="mb-3 flex items-center gap-2 text-sm font-semibold capitalize text-ink">
              <input
                type="checkbox"
                className="size-4 accent-[#3fa535]"
                checked={allOn}
                disabled={readOnly}
                onChange={(e) => toggleModule(permissions, e.target.checked)}
              />
              {module.replaceAll("-", " ")}
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              {permissions.map((p) => {
                const scope = grants[p.key];
                return (
                  <div key={p.key} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-field px-3 py-2">
                    <label className="flex min-w-0 items-center gap-2 text-sm text-ink" title={p.description ?? p.key}>
                      <input
                        type="checkbox"
                        className="size-4 shrink-0 accent-[#3fa535]"
                        checked={!!scope}
                        disabled={readOnly}
                        onChange={(e) => toggle(p.key, e.target.checked)}
                      />
                      <span className="truncate">{p.label}</span>
                    </label>
                    {showScope && scope && (
                      <select
                        aria-label={`Scope for ${p.label}`}
                        value={scope}
                        disabled={readOnly}
                        onChange={(e) => onChange({ ...grants, [p.key]: e.target.value })}
                        className="h-8 cursor-pointer rounded border border-line bg-surface px-2 text-xs text-ink"
                      >
                        {SCOPES.map((s) => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
