import { useLocation, useNavigate } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import { errorMessage } from "../../../lib/errorMessage";
import SellerForm from "../sellers/components/SellerForm";
import { useActiveSalesManagers, useCreateSeller } from "../sellers/hooks/useSellers";
import { emptySeller } from "../sellers/schemas/sellerSchema";
import { useBasePath } from "../../auth/hooks/useBasePath";
import { useAuth } from "../../auth/context/AuthContext";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { toast } from "../../../lib/toast";


export default function AddSellerPage() {
  const LIST = `${useBasePath()}/sellers`;
  const navigate = useNavigate();
  const initialLeadId = useLocation().state?.leadId; // set by "Create seller" on a Won lead
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const { mutate, isPending, error } = useCreateSeller();
  const managers = useActiveSalesManagers();
  const currentManager = managers.data?.find((manager) => manager.userId === user?.id);

  return (
    <div className="space-y-3">
      <PageHeader title="Create Seller" actionLabel="Manage Sellers" actionTo={LIST} />
      <section className="rounded-md bg-surface p-6">
        {managers.isError && <p role="alert" className="mb-4 text-sm text-red-600">Couldn't load Sales Managers.</p>}
        <SellerForm
          defaultValues={emptySeller}
          initialLeadId={initialLeadId}
          managerOptions={managers.data ?? []}
          currentManagerId={currentManager?.id}
          isAdmin={isAdmin}
          managerOptionsLoading={managers.isPending}
          isSubmitting={isPending}
          submitLabel="Submit"
          serverError={error && errorMessage(error)}
          onCancel={() => navigate(LIST)}
          onSubmit={(values) =>
            mutate({
              sellerName: values.sellerName,
              email: values.email,
              mobileNumber: values.mobileNumber,
              contactEmail: values.email,
              leadId: values.leadId,
              managerId: isAdmin ? values.managerId : currentManager?.id,
              combinedMonthlySales: isAdmin ? values.combinedMonthlySales : undefined,
            }, {
              onSuccess: (data) => {
                toast.success(data.message ?? "Seller created.");
                navigate(LIST);
              },
            })
          }
        />
      </section>
    </div>
  );
}