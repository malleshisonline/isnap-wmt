import { useQuery } from "@tanstack/react-query";
import { getLeadSummary } from "../../admin/leads/api/leadsApi";

// Under "leads", so saving a lead or a follow-up refreshes the dashboard too.
export const useLeadSummary = () =>
  useQuery({ queryKey: ["leads", "summary"], queryFn: getLeadSummary });
