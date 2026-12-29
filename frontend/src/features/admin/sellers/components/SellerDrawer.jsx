import Drawer from "../../../../components/ui/Drawer";
import { errorMessage } from "../../../../lib/errorMessage";
import { useSellerQuery, useUpdateSeller } from "../hooks/useSellers";
import { toFormData, toFormValues } from "../schemas/sellerSchema";
import SellerDetails from "./SellerDetails";
import SellerForm from "./SellerForm";

export default function SellerDrawer({ sellerId, readOnly, isAdmin, onClose, onSaved }) {
  const { data: seller, isPending, isError } = useSellerQuery(sellerId);
  const update = useUpdateSeller();

  return (
    <Drawer wide title={readOnly ? "Seller Details" : "Edit Seller"} onClose={onClose}>
      {isPending && <div className="h-40 animate-pulse rounded bg-field" />}
      {isError && <p role="alert" className="text-sm text-red-600">Couldn't load this seller.</p>}

      {seller && readOnly && <SellerDetails seller={seller} isAdmin={isAdmin} onClose={onClose} />}

      {seller && !readOnly && (
        <SellerForm
          mode="edit"
          seller={seller}
          isAdmin={isAdmin}
          defaultValues={toFormValues(seller)}
          isSubmitting={update.isPending}
          submitLabel="Save Changes"
          serverError={update.error && errorMessage(update.error)}
          onCancel={onClose}
          onSubmit={(values, logo) =>
            update.mutate(
              { id: seller.id, formData: toFormData(values, { logo, isCreate: false, isAdmin }) },
              { onSuccess: () => onSaved("Seller updated.") }
            )
          }
        />
      )}
    </Drawer>
  );
}