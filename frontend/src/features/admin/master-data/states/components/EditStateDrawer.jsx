import Drawer from "../../../../../components/ui/Drawer";
import { stateErrorMessage, useUpdateState } from "../hooks/useStates";
import { stateToFormValues, stateToPayload } from "../schemas/stateSchema";
import StateForm from "./StateForm";

export default function EditStateDrawer({ state, readOnly, onClose, onSaved }) {
  const { mutate, isPending, error } = useUpdateState();

  return (
    <Drawer title={readOnly ? "State Details" : "Edit State"} onClose={onClose}>
      <StateForm
        defaultValues={stateToFormValues(state)}
        readOnly={readOnly}
        isSubmitting={isPending}
        submitLabel="Save Changes"
        serverError={error && stateErrorMessage(error)}
        onCancel={onClose}
        onSubmit={(values) =>
          mutate({ id: state.id, payload: stateToPayload(values) }, {
            onSuccess: () => onSaved("State updated."),
          })
        }
      />
    </Drawer>
  );
}
