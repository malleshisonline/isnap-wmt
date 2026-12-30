import { useState } from "react";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { FormField, Select, Textarea } from "../../../components/ui/FormField";
import { errorMessage } from "../../../lib/errorMessage";
import { toast } from "../../../lib/toast";
import { count } from "../../admin/service-delivery/schemas/deliverySchema";
import { useAssignees, useAssignTasks } from "../hooks/useTasks";
import { isInHand } from "../schemas/tasksSchema";

// All tasks must belong to one department
export default function AssignDialog({ tasks, onClose, onAssigned }) {
  const [employeeId, setEmployeeId] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const { data: employees = [], isPending: loading, error: loadError } = useAssignees(tasks[0].department.id);
  const assign = useAssignTasks();

  const needsReason = tasks.some(isInHand);
  const choices = employees.filter((employee) => tasks.length > 1 || employee.id !== tasks[0].assignee?.id);

  const submit = () => {
    if (!employeeId) return setProblem("Choose an employee.");
    if (needsReason && !reason.trim()) return setProblem("Give a reason for reassigning.");
    setProblem("");
    assign.mutate(
      { taskIds: tasks.map((task) => task.id), employeeId, ...(needsReason && { reason: reason.trim() }) },
      {
        onSuccess: () => {
          toast.success(`${count(tasks.length, "task")} assigned to ${employees.find((e) => e.id === employeeId).name}.`);
          onAssigned?.();
          onClose();
        },
      },
    );
  };

  return (
    <ConfirmDialog
      title={needsReason ? "Reassign" : "Assign"}
      description={tasks.length === 1 ? tasks[0].title : `${tasks.length} tasks of ${tasks[0].department.name}`}
      confirmLabel={needsReason ? "Reassign" : "Assign"}
      tone="primary"
      pending={assign.isPending}
      error={problem || (loadError && errorMessage(loadError, "Couldn't load employees.")) || (assign.error && errorMessage(assign.error))}
      onConfirm={submit}
      onCancel={onClose}
    >
      <FormField id="assign-to" label="Employee" required className="mt-4">
        <Select id="assign-to" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
          <option value="">{loading ? "Loading..." : "Choose an employee"}</option>
          {choices.map((employee) => (
            <option key={employee.id} value={employee.id}>{employee.name} ({count(employee.openTasks, "open task")})</option>
          ))}
        </Select>
      </FormField>
      {!loading && !loadError && choices.length === 0 && (
        <p className="mt-2 text-sm text-muted">There is no other active employee in {tasks[0].department.name}.</p>
      )}
      {needsReason && (
        <FormField id="assign-reason" label="Why are you reassigning?" required className="mt-4">
          <Textarea id="assign-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormField>
      )}
    </ConfirmDialog>
  );
}
