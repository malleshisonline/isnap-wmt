import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDocuments, saveBankAccount, uploadDocument } from "../api/documentsApi";

const DOCUMENTS = ["seller-documents"];

export const useDocuments = () => useQuery({ queryKey: DOCUMENTS, queryFn: getDocuments });

/**
 * Saves the bank details (if given) and every chosen file, one after the other.
 * One failure doesn't stop the rest. Resolves to { saved: [type], errors: { [type]: error } };
 * the bank details use the key "BANK_DETAILS".
 */
export function useSaveDocuments() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { pendingMessage: "Saving your documents…" },
    mutationFn: async ({ bank, files = [] }) => {
      const jobs = files.map((entry) => [entry.type, () => uploadDocument(entry)]);
      if (bank) jobs.unshift(["BANK_DETAILS", () => saveBankAccount(bank)]);

      const result = { saved: [], errors: {} };
      for (const [key, run] of jobs) {
        try {
          queryClient.setQueryData(DOCUMENTS, await run()); // each answer is the updated list
          result.saved.push(key);
        } catch (error) {
          result.errors[key] = error;
        }
      }
      return result;
    },
  });
}
