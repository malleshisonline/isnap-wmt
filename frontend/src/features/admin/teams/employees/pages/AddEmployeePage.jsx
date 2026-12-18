import { useNavigate } from "react-router-dom";
import PageHeader from "../../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../../lib/errorMessage";
import EmployeeForm from "../components/EmployeeForm";
import { useCreateEmployee } from "../hooks/useemployees";
import { emptyEmployee } from "../schemas/employeesSchema";

const LIST = "/admin/teams/employees";

export default function AddEmployeePage() {
  const navigate = useNavigate();
  const { mutate, isPending, error } = useCreateEmployee();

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
          serverError={error && errorMessage(error)}
          onCancel={() => navigate(LIST)}
          onSubmit={(payload) =>
            mutate(payload, {
              onSuccess: (data) =>
                navigate(LIST, {
                  state: {
                    notice: data?.message ?? "Employee created.",
                  },
                }),
            })
          }
        />
      </section>
    </div>
  );
}
