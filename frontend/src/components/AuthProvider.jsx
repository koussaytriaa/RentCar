import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "../AuthContext";
import {
  SESSION_EXPIRED_EVENT,
  apiRequest,
  clearSession,
  getStoredUser,
  hasSession,
  saveSession,
  saveUser,
} from "../lib/api";

const readUser = () => (hasSession() ? getStoredUser() : null);

// Champs du profil gardés dans la session (affichés dans la barre du haut).
// Le CIN n'y est jamais copié : il reste sur la page Profil.
const resume = (u) => ({
  id: u.id,
  nom: u.nom,
  email: u.email,
  role: u.role,
  telephone: u.telephone,
  photo: u.photo,
  profileComplete: u.profileComplete,
  verified: u.verified,
  correction: u.correction || null, // demande de correction de l'admin (bannière)
});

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
    saveSession({ ...session, user: resume(session.user) });
    setUser(resume(session.user));
  }, []);

  // Après une modification du profil (photo, nom, CIN...) ou une vérification par l'admin.
  const updateUser = useCallback((u) => {
    saveUser(resume(u));
    setUser(resume(u));
  }, []);

  // Relit le profil : le badge « vérifié » ou une demande de correction a pu arriver entre-temps.
  const relireProfil = useCallback(
    () =>
      apiRequest("/users/me")
        .then(({ user: u }) => hasSession() && updateUser(u))
        .catch(() => {}), // 401 : déjà géré par apiRequest (déconnexion)
    [updateUser]
  );

  // Au chargement de l'application.
  const connecte = Boolean(user);
  useEffect(() => {
    if (connecte) relireProfil();
  }, [connecte, relireProfil]);

  // L'unique façon de se déconnecter dans l'application.
  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, login, logout, updateUser, relireProfil }),
    [user, login, logout, updateUser, relireProfil]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
