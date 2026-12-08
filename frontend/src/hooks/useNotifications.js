import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

const INTERVALLE = 30 * 1000;
// Émis après « tout marquer comme lu » sur la page Notifications : la cloche se met à jour.
export const NOTIFICATIONS_EVENT = "rentcar:notifications";

// Nombre de notifications non lues (pastille de la cloche), relu toutes les 30 secondes
// et quand l'onglet redevient visible. Pas de WebSocket : simple et suffisant ici.
export default function useNotificationCount(actif) {
  const [nonLues, setNonLues] = useState(0);

  const relire = useCallback(() => {
    apiRequest("/notifications/count")
      .then(({ nonLues: n }) => setNonLues(n))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!actif) return undefined;
    relire();
    const timer = setInterval(() => document.visibilityState === "visible" && relire(), INTERVALLE);
    window.addEventListener("focus", relire);
    window.addEventListener(NOTIFICATIONS_EVENT, relire);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", relire);
      window.removeEventListener(NOTIFICATIONS_EVENT, relire);
    };
  }, [actif, relire]);

  return { nonLues, relire };
}

// Signale aux autres composants (la cloche) que les notifications ont changé.
export const signalerNotifications = () => window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
