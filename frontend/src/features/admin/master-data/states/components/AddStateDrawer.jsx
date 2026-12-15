import Drawer from "../../../../../components/ui/Drawer";
import { stateErrorMessage, useCreateState } from "../hooks/useStates";
import { emptyState, stateToPayload } from "../schemas/stateSchema";
import StateForm from "./StateForm";

export default function AddStateDrawer({ onClose, onCreated }) {
  const { mutate, isPending, error } = useCreateState();

  return (
    <Drawer title="Add State" onClose={onClose}>
      <StateForm
        defaultValues={emptyState}
        isSubmitting={isPending}
        submitLabel="Add State"
        serverError={error && stateErrorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) =>
          mutate(stateToPayload(values), {
            onSuccess: () => onCreated("State created."),
          })
        }
      />
    </Drawer>
  );
}
