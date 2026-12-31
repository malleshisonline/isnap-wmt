import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getProducts, removeProduct, submitProductFile, submitProductLink } from "../api/productsApi";

const KEY = ["seller-products"];

export const useProducts = () => useQuery({ queryKey: KEY, queryFn: getProducts });

const useProductMutation = (mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: (data) => queryClient.setQueryData(KEY, data) });
};

export const useSubmitFile = () => useProductMutation(submitProductFile);
export const useSubmitLink = () => useProductMutation(submitProductLink);
export const useRemoveProduct = () => useProductMutation(removeProduct);
