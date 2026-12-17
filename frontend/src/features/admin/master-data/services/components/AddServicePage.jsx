import Drawer from "../../../../../components/ui/Drawer";
import { serviceErrorMessage, useCreateService } from "../hooks/useServices";
import { emptyService, serviceToPayload } from "../schemas/serviceSchema";
import ServiceForm from "./ServiceForm";

export default function AddServicePage({ teams, teamsLoading, teamsError, onClose, onCreated }) {
  const { mutate, isPending, error } = useCreateService();

  return (
    <Drawer title="Add Service" onClose={onClose}>
      <ServiceForm
        defaultValues={emptyService}
        teams={teams}
        teamsLoading={teamsLoading}
        teamsError={teamsError}
        isSubmitting={isPending}
        submitLabel="Add Service"
        serverError={error && serviceErrorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) =>
          mutate(serviceToPayload(values), {
            onSuccess: () => onCreated("Service created."),
          })
        }
      />
    </Drawer>
  );
}