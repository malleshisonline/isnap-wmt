import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import { toast } from "../../../../lib/toast";
import { errorMessage } from "./resource";

// mutation: a delete mutation that takes `target`. The server refuses records that are in use and says why.
export default function DeleteDialog({ noun, name, detail = "", mutation, target, onClose, onDeleted }) {
  const close = () => {
    mutation.reset();
    onClose();
  };
  const confirm = () =>
    mutation.mutate(target, {
      onSuccess: () => {
        toast.success(`${name} deleted.`);
        onDeleted?.();
        close();
      },
    });

  return (
    <ConfirmDialog
      title={`Delete this ${noun}?`}
      description={`${name} will be deleted permanently.${detail && ` ${detail}`} This can't be undone.`}
      confirmLabel="Delete"
      pendingLabel="Deleting..."
      pending={mutation.isPending}
      error={mutation.error && errorMessage(mutation.error)}
      onConfirm={confirm}
      onCancel={close}
    />
  );
}
