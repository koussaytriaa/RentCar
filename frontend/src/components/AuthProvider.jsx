import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "../AuthContext";
import {
  SESSION_EXPIRED_EVENT,
  clearSession,
  getStoredUser,
  hasSession,
  saveSession,
} from "../lib/api";

const readUser = () => (hasSession() ? getStoredUser() : null);

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);

  useEffect(() => {
    const sync = () => setUser(readUser());
    // Token refusé par l'API, ou connexion / déconnexion dans un autre onglet.
    window.addEventListener(SESSION_EXPIRED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const login = useCallback((session) => {
    saveSession(session);
    setUser(session.user);
  }, []);

  // L'unique façon de se déconnecter dans l'application.
  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
