import Drawer from "../../../../../components/ui/Drawer";
import { serviceErrorMessage, useUpdateService } from "../hooks/useServices";
import { serviceToFormValues, serviceToPayload } from "../schemas/serviceSchema";
import ServiceForm from "./ServiceForm";

export default function EditServiceDrawer({
  service,
  readOnly,
  teams,
  teamsLoading,
  teamsError,
  onClose,
  onSaved,
}) {
  const { mutate, isPending, error } = useUpdateService();

  return (
    <Drawer title={readOnly ? "Service Details" : "Edit Service"} onClose={onClose}>
      <ServiceForm
        defaultValues={serviceToFormValues(service)}
        teams={teams}
        teamsLoading={teamsLoading}
        teamsError={teamsError}
        readOnly={readOnly}
        isSubmitting={isPending}
        submitLabel="Save Changes"
        serverError={error && serviceErrorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) =>
          mutate({ id: service.id, payload: serviceToPayload(values) }, {
            onSuccess: () => onSaved("Service updated."),
          })
        }
      />
    </Drawer>
  );
}