
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { useQueryClient } from "@tanstack/react-query";
import {
  loginUser,
  getCurrentUser,
  logoutUser,
  meQueryKey,
} from "../api/authApi";

const AuthContext = createContext(null);

// Login and /auth/me both return { user, access }. Putting it in the cache that
// usePermissions reads lets the sidebar render complete, without a second request.
const rememberAccess = (queryClient, result) => {
  if (result?.user && result.access) {
    queryClient.setQueryData(meQueryKey(result.user.id), result);
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const result = await getCurrentUser();
        const currentUser = result.user;

        if (
          !currentUser ||
          currentUser.accountStatus !== "ACTIVE"
        ) {
          if (!cancelled) setUser(null);
          return;
        }

        if (!cancelled) {
          rememberAccess(queryClient, result);
          setUser(currentUser);
        }
      } catch (error) {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  async function login(credentials) {
    const result = await loginUser(credentials);
    const authenticatedUser = result.user;

    if (
      !authenticatedUser ||
      authenticatedUser.accountStatus !== "ACTIVE"
    ) {
      throw new Error("Your account is not active.");
    }

    rememberAccess(queryClient, result);
    setUser(authenticatedUser);
    return authenticatedUser;
  }

  // After users edit their own profile, so the top bar shows the new name and photo
  const updateUser = (changes) => setUser((current) => current && { ...current, ...changes });

  async function logout() {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}
