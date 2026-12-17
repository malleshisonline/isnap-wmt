import Drawer from "../../../../components/ui/Drawer";
import LeadForm from "../../../admin/leads/components/LeadForm";
import { errorMessage, useCreateLead } from "../../../admin/leads/hooks/useLeads";
import { emptyLead, toPayload } from "../../../admin/leads/schemas/leadSchema";

export default function AddLeadPage({ onClose, onCreated }) {
  const { mutate, isPending, error } = useCreateLead();

  return (
    <Drawer title="Add Lead" onClose={onClose}>
      <LeadForm
        defaultValues={emptyLead}
        isSubmitting={isPending}
        submitLabel="Submit"
        serverError={error && errorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) =>
          mutate(toPayload(values), {
            onSuccess: () => onCreated("Lead created."),
          })
        }
      />
    </Drawer>
  );
}