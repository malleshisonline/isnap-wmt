import { useAuth } from "../context/AuthContext";

/**
 * "/admin", "/manager", "/employee" or "/seller": the URL prefix of the logged-in user's
 * section. Use it for links so the same page works for every role, e.g. `${base}/leads`.
 */
export function useBasePath() {
  const { user } = useAuth();
  return user ? `/${user.role.toLowerCase()}` : "";
}
