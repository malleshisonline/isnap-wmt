import { useNavigate } from "react-router-dom";
import PageHeader from "../../../../../components/ui/PageHeader";
import { errorMessage } from "../../../../../lib/errorMessage";
import CategoryForm from "../components/CategoryForm";
import { useCreateCategory } from "../hooks/useCategories";
import { emptyCategory,toPayload } from "../schemas/categorySchema";
import { useBasePath } from "../../../../auth/hooks/useBasePath";
import { toast } from "../../../../../lib/toast";


export default function AddCategoryPage() {
  const LIST = `${useBasePath()}/master-data/categories`;
  const navigate = useNavigate();
  const { mutate, isPending, error } = useCreateCategory();

  return (
    <div className="space-y-3">
      <PageHeader title="Categories" actionLabel="Manage Categories" actionTo={LIST} />
      <section className="rounded-md bg-surface p-6">
        <CategoryForm
          defaultValues={emptyCategory}
          isSubmitting={isPending}
          submitLabel="Submit"
          serverError={error && errorMessage(error)}
          onCancel={() => navigate(LIST)}
          onSubmit={(values, file) =>
            mutate({ payload: toPayload(values), file }, {
              onSuccess: () => {
                toast.success("Category created.");
                navigate(LIST);
              },
            })
          }
        />
      </section>
    </div>
  );
}