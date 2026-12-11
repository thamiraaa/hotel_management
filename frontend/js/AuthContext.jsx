import { useEffect, useMemo, useState } from "react";
import { AuthContext } from "./authContext.js";
import { api } from "./api.js";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    api("/auth/me")
      .then(({ user: current }) => setUser(current))
      .catch((error) => {
        if (error.status !== 401) setAuthError(error.message);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    authError,
    async login(credentials) {
      const result = await api("/auth/login", { method: "POST", body: credentials });
      setUser(result.user);
      return result.user;
    },
    async register(values) {
      const result = await api("/auth/register", { method: "POST", body: values });
      setUser(result.user);
      return result.user;
    },
    async logout() {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
    },
  }), [user, loading, authError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
