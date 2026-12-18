import Drawer from "../../../../../components/ui/Drawer";
import { errorMessage } from "../../../../../lib/errorMessage";
import { useEditEmployee, useEmployeeByIdQuery } from "../hooks/useemployees";
import { toFormValues,toEmployeePayload } from '../schemas/employeesSchema'
import EmployeeDetails from "./EmployeeDetails";
import EmployeeForm from "./EmployeeForm";

export default function EmployeeDrawer({ employeeId, readOnly, onClose, onSaved }) {
  const { data: employee, isPending, isError } = useEmployeeByIdQuery(employeeId);
  const edit = useEditEmployee();

  return (
    <Drawer wide title={readOnly ? "Employee Details" : "Edit Employee"} onClose={onClose}>
      {isPending && <div className="h-40 animate-pulse rounded bg-field" />}
      {isError && <p role="alert" className="text-sm text-red-600">Couldn't load this employee.</p>}
      {employee && readOnly && <EmployeeDetails employee={employee} onClose={onClose} />}
      {employee && !readOnly && (
        <EmployeeForm
          mode="edit"
          employee={employee}
          defaultValues={toFormValues(employee)}
          isSubmitting={edit.isPending}
          submitLabel="Save Changes"
          serverError={edit.error && errorMessage(edit.error)}
          onCancel={onClose}
          onSubmit={(values, files) =>
            edit.mutate(
              { id: employee.id, formData: toEmployeePayload(values, { ...files, isCreate: false }) },
              { onSuccess: () => onSaved("Employee updated.") }
            )
          }
        />
      )}
    </Drawer>
  );
}