import { useQuery } from "@tanstack/react-query";
import { getCurrentUser, meQueryKey } from "../api/authApi";
import { useAuth } from "../context/AuthContext";

/**
 * can("leads.view")      -> true when the logged-in user has the permission
 * scopeOf("leads.view")  -> "OWN" | "DEPARTMENT" | "ALL" | undefined
 * The server checks permissions again on every request; this is only for showing or hiding UI.
 */
export function usePermissions() {
  const { user } = useAuth();
  const { data, isPending } = useQuery({
    queryKey: meQueryKey(user?.id),
    queryFn: getCurrentUser,
    enabled: !!user,
    staleTime: 60 * 1000,
  });

  const access = data?.access;
  const scopes = new Map((access?.permissions ?? []).map((p) => [p.key, p.scope]));

  return {
    loading: !!user && isPending,
    role: access?.role ?? null,
    isAdmin: !!access?.isAdmin,
    modules: access?.modules ?? [],
    can: (key) => !!access?.isAdmin || scopes.has(key),
    scopeOf: (key) => (access?.isAdmin ? "ALL" : scopes.get(key)),
  };
}
