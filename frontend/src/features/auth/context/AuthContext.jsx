
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  loginUser,
  getCurrentUser,
  logoutUser,
} from "../api/authApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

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

        if (!cancelled) setUser(currentUser);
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
  }, []);

  async function login(credentials) {
    const result = await loginUser(credentials);
    const authenticatedUser = result.user;

    if (
      !authenticatedUser ||
      authenticatedUser.accountStatus !== "ACTIVE"
    ) {
      throw new Error("Your account is not active.");
    }

    setUser(authenticatedUser);
    return authenticatedUser;
  }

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
