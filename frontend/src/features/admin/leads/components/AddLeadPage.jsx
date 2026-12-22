import { Upload } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../../../components/ui/PageHeader";
import LeadForm from "./LeadForm";
import { errorMessage, useCreateLead } from "../hooks/useLeads";
import { emptyLead, toPayload } from "../schemas/leadSchema";
import { useBasePath } from "../../../auth/hooks/useBasePath";


export default function AddLeadPage() {
  const LIST = `${useBasePath()}/leads`;
  const navigate = useNavigate();
  const { mutate, isPending, error } = useCreateLead();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Add Lead"
        actionLabel="Bulk Import"
        actionTo={`${LIST}/import`}
        actionIcon={Upload}
      />
      <section className="rounded-xl border border-line bg-surface p-6 shadow-sm">
        <LeadForm
          defaultValues={emptyLead}
          isSubmitting={isPending}
          submitLabel="Create Lead"
          serverError={error && errorMessage(error)}
          onCancel={() => navigate(LIST)}
          onSubmit={(values) =>
            mutate(toPayload(values), {
              onSuccess: () =>
                navigate(LIST, { state: { notice: "Lead created." } }),
            })
          }
        />
      </section>
    </div>
  );
}