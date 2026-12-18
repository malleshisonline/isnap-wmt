import Drawer from "../../../../../components/ui/Drawer";
import { errorMessage } from "../../../../../lib/errorMessage";
import { useDepartmentByIdQuery,useEditDepartment } from "../hooks/useDepartments";

import { toFormValues,toPayload } from "../schemas/departmentsSchema";

import DepartmentForm from "./DepartmentForm";

export default function DepartmentDrawer({ departmentId, readOnly, onClose, onSaved }) {
  const { data: department, isPending, isError } = useDepartmentByIdQuery(departmentId);
  const edit = useEditDepartment();

  return (
    <Drawer title={readOnly ? "Department Details" : "Edit Department"} onClose={onClose}>
      {isPending && <div className="h-40 animate-pulse rounded bg-field" />}
      {isError && <p role="alert" className="text-sm text-red-600">Couldn't load this department.</p>}
      {department && (
        <DepartmentForm
          departmentId={department.id}
          currentEmployees={department.employees}
          readOnly={readOnly}
          defaultValues={toFormValues(department)}
          isSubmitting={edit.isPending}
          submitLabel="Save Changes"
          serverError={edit.error && errorMessage(edit.error)}
          onCancel={onClose}
          onSubmit={(values) =>
            edit.mutate(
              { id: department.id, payload: toUpdatePayload(values) },
              { onSuccess: () => onSaved("Department updated.") }
            )
          }
        />
      )}
    </Drawer>
  );
}