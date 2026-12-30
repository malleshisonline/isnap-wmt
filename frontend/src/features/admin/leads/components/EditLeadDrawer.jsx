import Drawer from "../../../../components/ui/Drawer";
import { errorMessage, useUpdateLead } from "../hooks/useLeads";
import { toFormValues, toPayload } from "../schemas/leadSchema";
import LeadForm from "./LeadForm";

export default function EditLeadDrawer({ lead, readOnly, onClose, onSaved }) {
  const { mutate, isPending, error } = useUpdateLead();

  return (
    <Drawer title={readOnly ? "Lead Details" : "Edit Lead"} onClose={onClose}>
      <LeadForm
        columns={2}
        showStatus
        currentAssignee={lead.assignedTo && { id: lead.assignedTo.id, name: lead.assignedTo.user.name }}
        readOnly={readOnly}
        defaultValues={toFormValues(lead)}
        isSubmitting={isPending}
        submitLabel="Save Changes"
        serverError={error && errorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) =>
          mutate({ id: lead.id, previous: lead, payload: toPayload(values) }, { onSuccess: onSaved })
        }
      />
    </Drawer>
  );
}