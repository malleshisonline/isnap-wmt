import { useNavigate } from "react-router-dom";
import PageHeader from "../../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../../lib/errorMessage";
import DepartmentForm from "../components/DepartmentForm";
import { useCreateDepartment } from "../hooks/useDepartments";
import { emptyDepartment,toPayload } from "../schemas/departmentsSchema";
import { useBasePath } from "../../../../auth/hooks/useBasePath";
import { toast } from "../../../../../lib/toast";


export default function AddDepartmentPage() {
  const LIST = `${useBasePath()}/teams/departments`;
  const navigate = useNavigate();
  const { mutate, isPending, error } = useCreateDepartment();

  return (
    <div className="space-y-3">
      <PageHeader title="Departments" actionLabel="Manage Departments" actionTo={LIST} />
      <section className="rounded-md bg-surface p-6">
        <DepartmentForm
          defaultValues={emptyDepartment}
          isSubmitting={isPending}
          submitLabel="Submit"
          serverError={error && errorMessage(error)}
          onCancel={() => navigate(LIST)}
          onSubmit={(values) =>
            mutate(toPayload(values), {
              onSuccess: () => {
                toast.success("Department created.");
                navigate(LIST);
              },
            })
          }
        />
      </section>
    </div>
  );
}