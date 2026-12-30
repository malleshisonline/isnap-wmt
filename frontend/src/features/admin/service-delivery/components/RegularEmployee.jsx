import { errorMessage } from "../../../../lib/errorMessage";
import { toast } from "../../../../lib/toast";
import { useAssignees } from "../../../tasks/hooks/useTasks";
import { useSetRegularEmployee } from "../hooks/usePurchasedServices";

// Who gets each new task of a repeating schedule
export default function RegularEmployee({ service, schedule }) {
  const { data: employees = [] } = useAssignees(service.delivery.departmentId);
  const { mutate, isPending } = useSetRegularEmployee();
  const { assignee } = schedule;
  const listed = employees.some((employee) => employee.id === assignee?.id);

  const change = (employeeId) =>
    mutate({ id: service.id, scheduleId: schedule.id, employeeId: employeeId || null }, {
      onSuccess: () => toast.success(employeeId ? "New tasks will go to this employee." : "New tasks will start unassigned."),
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <div className="w-full sm:w-56">
      <select
        aria-label={`Regular employee for ${schedule.title}${schedule.marketplace ? `, ${schedule.marketplace}` : ""}`}
        value={assignee?.id ?? ""}
        disabled={isPending}
        onChange={(e) => change(e.target.value)}
        className="h-11 w-full cursor-pointer rounded-md border border-line bg-field px-3 text-sm text-ink disabled:cursor-wait disabled:opacity-60"
      >
        <option value="">No regular employee</option>
        {assignee && !listed && <option value={assignee.id}>{assignee.name}</option>}
        {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
      </select>
      {assignee && !assignee.available && (
        <p className="mt-1 text-xs text-red-700">Not available, so new tasks start unassigned.</p>
      )}
    </div>
  );
}
