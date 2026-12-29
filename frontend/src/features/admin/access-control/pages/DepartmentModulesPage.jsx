import { useState } from "react";
import PageHeader from "../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../lib/errorMessage";
import { useDepartmentLookup } from "../../teams/departments/hooks/useDepartments";
import { ErrorBanner, Panel } from "../components/Feedback";
import { useDepartmentModules, useSetDepartmentModules } from "../hooks/useAccess";
import { toast } from "../../../../lib/toast";

export default function DepartmentModulesPage() {
  const departments = useDepartmentLookup();
  const [picked, setPicked] = useState("");
  const departmentId = picked || departments.data?.[0]?.id || "";
  const modules = useDepartmentModules(departmentId);
  const save = useSetDepartmentModules();
  const [edits, setEdits] = useState({});

  const isOn = (m) => edits[m.module] ?? m.enabled;
  const changed = (modules.data?.modules ?? []).filter((m) => isOn(m) !== m.enabled);

  const onSave = () =>
    save.mutate(
      { departmentId, modules: changed.map((m) => ({ module: m.module, enabled: isOn(m) })) },
      {
        onSuccess: () => {
          setEdits({});
          toast.success(`Modules saved for ${modules.data.department.name}.`);
        },
      },
    );

  return (
    <div className="space-y-5">
      <PageHeader title="Department Modules" />

      <ErrorBanner
        message={
          (departments.error && errorMessage(departments.error, "Couldn't load departments.")) ||
          (modules.error && errorMessage(modules.error, "Couldn't load modules.")) ||
          (save.error && errorMessage(save.error, "Couldn't save modules."))
        }
      />

      <Panel
        title="Modules this department can use"
        subtitle="People in a department only get permissions for modules switched on here, whatever their role allows."
      >
        <div className="space-y-5 p-5">
          <label className="block w-full text-sm text-ink sm:max-w-sm">
            <span className="mb-2 block">Department</span>
            <select
              value={departmentId}
              onChange={(e) => { setEdits({}); save.reset(); setPicked(e.target.value); }}
              className="h-12 w-full cursor-pointer rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none transition focus:ring-2 focus:ring-[#3fa535]"
            >
              {(departments.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>

          {modules.isFetching && !modules.data && <div className="h-32 animate-pulse rounded-lg bg-field" />}

          {modules.data && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modules.data.modules.map((m) => (
                <label key={m.module} className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-field px-4 py-3 text-sm capitalize text-ink">
                  {m.module.replaceAll("-", " ")}
                  <input
                    type="checkbox"
                    className="size-5 accent-[#3fa535]"
                    checked={isOn(m)}
                    onChange={(e) => setEdits({ ...edits, [m.module]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            {modules.data && !changed.length && <p className="text-sm text-muted">Switch a module on or off to save.</p>}
            <button
              type="button"
              disabled={!changed.length || save.isPending}
              onClick={onSave}
              className="h-12 w-full min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {save.isPending ? "Saving..." : "Save Modules"}
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
