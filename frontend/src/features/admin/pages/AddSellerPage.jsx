import { useNavigate } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import { errorMessage } from "../../../lib/errorMessage";
import SellerForm from "../sellers/components/SellerForm";
import { useCreateSeller } from "../sellers/hooks/useSellers";
import { emptySeller, toFormData } from "../sellers/schemas/sellerSchema";
import { useServiceOptions } from "../services/hooks/useServiceOptions";

const LIST = "/admin/sellers";

export default function AddSellerPage() {
  const navigate = useNavigate();
  const { mutate, isPending, error } = useCreateSeller();
  const services = useServiceOptions();

  return (
    <div className="space-y-3">
      <PageHeader title="Create Seller" actionLabel="Manage Sellers" actionTo={LIST} />
      <section className="rounded-md bg-surface p-6">
        {services.isError && <p role="alert" className="mb-4 text-sm text-red-600">Couldn't load services.</p>}
        <SellerForm
          defaultValues={emptySeller}
          serviceOptions={services.data ?? []}
          isSubmitting={isPending}
          submitLabel="Submit"
          serverError={error && errorMessage(error)}
          onCancel={() => navigate(LIST)}
          onSubmit={(values, logo) =>
            mutate(toFormData(values, { logo, isCreate: true }), {
              onSuccess: (data) => navigate(LIST, { state: { notice: data.message ?? "Seller created." } }),
            })
          }
        />
      </section>
    </div>
  );
}