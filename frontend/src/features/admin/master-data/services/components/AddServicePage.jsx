import Drawer from "../../../../../components/ui/Drawer";
import { serviceErrorMessage, useCreateService } from "../hooks/useServices";
import { emptyService, serviceToPayload } from "../schemas/serviceSchema";
import ServiceForm from "./ServiceForm";

// Step one of a new service. Marketplaces and prices are added after it is saved.
export default function AddServicePage({ onClose, onCreated }) {
  const { mutate, isPending, error } = useCreateService();

  return (
    <Drawer title="Add Service" onClose={onClose}>
      <p className="mb-5 text-sm text-muted">
        Save the details first. You can then choose marketplaces and add pricing plans.
      </p>
      <ServiceForm
        defaultValues={emptyService}
        isSubmitting={isPending}
        submitLabel="Save and continue"
        serverError={error && serviceErrorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) => mutate(serviceToPayload(values), { onSuccess: onCreated })}
      />
    </Drawer>
  );
}
