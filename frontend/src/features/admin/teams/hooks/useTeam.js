import { useQuery } from "@tanstack/react-query";
import { getTeam } from "../api/teamsApi";

export const useTeam = () =>
  useQuery({
    queryKey: ["teams", "lookup"],
    queryFn: getTeam,
    staleTime: 5 * 60 * 1000,
  });