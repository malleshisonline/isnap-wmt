import Drawer from "../../../../../components/ui/Drawer";
import { serviceErrorMessage, useCreateService } from "../hooks/useServices";
import { emptyService, serviceToPayload } from "../schemas/serviceSchema";
import ServiceForm from "./ServiceForm";

export default function AddServicePage({ departments, departmentsLoading, departmentsError, onClose, onCreated }) {
  const { mutate, isPending, error } = useCreateService();

  return (
    <Drawer title="Add Service" onClose={onClose}>
      <ServiceForm
        defaultValues={emptyService}
        departments={departments}
        departmentsLoading={departmentsLoading}
        departmentsError={departmentsError}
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