import { useNavigate } from "react-router-dom";
import PageHeader from "../../../../../components/ui/PageHeader";
import EmployeeForm from "../components/EmployeeForm";
import { useCreateEmployee } from "../hooks/useemployees";
import { emptyEmployee } from "../schemas/employeesSchema";
import { useBasePath } from "../../../../auth/hooks/useBasePath";


export default function AddEmployeePage() {
  const LIST = `${useBasePath()}/teams/employees`;
  const navigate = useNavigate();
  const { mutateAsync, isPending } = useCreateEmployee();

  return (
    <div className="space-y-3">
      <PageHeader
        title="Create Employee"
        actionLabel="Manage Employees"
        actionTo={LIST}
      />
      <section className="rounded-md bg-surface p-6">
        <EmployeeForm
          defaultValues={emptyEmployee}
          isSubmitting={isPending}
          submitLabel="Submit"
          onCancel={() => navigate(LIST)}
          onSubmit={async (payload) => {
            const data = await mutateAsync(payload);
            navigate(LIST, {
              state: {
                notice: data?.message ?? "Employee created.",
              },
            });
          }}
        />
      </section>
    </div>
  );
}
