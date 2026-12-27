import Drawer from "../../../../components/ui/Drawer";
import { errorMessage } from "../../../../lib/errorMessage";
import { useServiceOptions } from "../../master-data/services/hooks/useServices";
import { useSellerQuery, useUpdateSeller } from "../hooks/useSellers";
import { toFormData, toFormValues } from "../schemas/sellerSchema";
import SellerDetails from "./SellerDetails";
import SellerForm from "./SellerForm";

export default function SellerDrawer({ sellerId, readOnly, isAdmin, onClose, onSaved }) {
  const { data: seller, isPending, isError } = useSellerQuery(sellerId);
  const options = useServiceOptions();
  const update = useUpdateSeller();

  // The details view doesn't need the service list.
  const loading = isPending || (!readOnly && options.isPending);

  // Services already on the seller may be inactive now, so keep them in the list.
  const known = new Map((options.data?.services ?? []).map((s) => [s.id, s]));
  seller?.sellerProfile?.services?.forEach(
    (row) => row.service && !known.has(row.service.id) && known.set(row.service.id, row.service)
  );

  return (
    <Drawer wide title={readOnly ? "Seller Details" : "Edit Seller"} onClose={onClose}>
      {loading && <div className="h-40 animate-pulse rounded bg-field" />}
      {isError && <p role="alert" className="text-sm text-red-600">Couldn't load this seller.</p>}

      {seller && !loading && readOnly && <SellerDetails seller={seller} isAdmin={isAdmin} onClose={onClose} />}

      {seller && !loading && !readOnly && (
        <SellerForm
          mode="edit"
          seller={seller}
          isAdmin={isAdmin}
          serviceOptions={[...known.values()]}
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