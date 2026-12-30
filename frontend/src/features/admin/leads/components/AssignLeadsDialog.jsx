import { useState } from "react";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import { FormField, Select } from "../../../../components/ui/FormField";
import { toast } from "../../../../lib/toast";
import { errorMessage, useAssigneesQuery, useAssignLeads } from "../hooks/useLeads";

const leadCount = (n) => `${n} ${n === 1 ? "lead" : "leads"}`;

export default function AssignLeadsDialog({ leadIds, onClose, onAssigned }) {
  const [assignedToId, setAssignedToId] = useState("");
  const [missing, setMissing] = useState(false);
  const assignees = useAssigneesQuery();
  const { mutate, isPending, error } = useAssignLeads();

  const assign = () => {
    if (!assignedToId) return setMissing(true);
    mutate({ leadIds, assignedToId }, {
      onSuccess: ({ data }) => {
        toast.success(`${leadCount(leadIds.length)} assigned to ${data.assignedTo.name}.`);
        onAssigned();
      },
    });
  };

  const failure = error
    ? errorMessage(error)
    : assignees.isError && errorMessage(assignees.error, "Couldn't load team members.");

  return (
    <ConfirmDialog
      title={`Assign ${leadCount(leadIds.length)}`}
      description="The sales employee will see these leads and can follow them up. Earlier follow-ups stay with the lead."
      confirmLabel="Assign"
      pendingLabel="Assigning..."
      tone="primary"
      pending={isPending}
      error={failure}
      onConfirm={assign}
      onCancel={onClose}
    >
      <FormField
        id="assignedToId"
        label="Sales employee"
        required
        className="mt-4"
        error={missing && !assignedToId ? { message: "Select a sales employee." } : undefined}
      >
        <Select id="assignedToId" value={assignedToId} disabled={assignees.isPending} onChange={(e) => setAssignedToId(e.target.value)}>
          <option value="">{assignees.isPending ? "Loading..." : "Select sales employee"}</option>
          {assignees.data?.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </Select>
      </FormField>
    </ConfirmDialog>
  );
}
