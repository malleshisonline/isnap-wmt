import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createCategory,deleteCategory,editCategory,getCategories } from "../api/categoriesApi";

export const useCategoriesQuery = (params) =>
  useQuery({
    queryKey: ["categories", params],
    queryFn: () => getCategories(params),
    placeholderData: keepPreviousData,
  });
  console.log(getCategories())

function useCategoryMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });
}

export const useCreateCategory = () => useCategoryMutation(createCategory);
export const useEditCategory = () => useCategoryMutation(editCategory);
export const useDeleteCategory = () => useCategoryMutation(deleteCategory);