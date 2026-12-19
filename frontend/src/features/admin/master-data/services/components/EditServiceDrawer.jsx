import Drawer from "../../../../../components/ui/Drawer";
import { serviceErrorMessage, useUpdateService } from "../hooks/useServices";
import { serviceToFormValues, serviceToPayload } from "../schemas/serviceSchema";
import ServiceForm from "./ServiceForm";

export default function EditServiceDrawer({
  service,
  readOnly,
  departments,
  departmentsLoading,
  departmentsError,
  onClose,
  onSaved,
}) {
  const { mutate, isPending, error } = useUpdateService();

  return (
    <Drawer title={readOnly ? "Service Details" : "Edit Service"} onClose={onClose}>
      <ServiceForm
        defaultValues={serviceToFormValues(service)}
        departments={departments}
        departmentsLoading={departmentsLoading}
        departmentsError={departmentsError}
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