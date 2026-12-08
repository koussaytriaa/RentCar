// Libellés d'interface. Les listes de choix (carburants, boîtes, villes) viennent de
// l'API : GET /api/cars/options, pour ne pas les dupliquer.

// tone → couleur du badge (voir components/ui/Badge.jsx).
export const STATUTS = {
  en_attente: { label: "En attente", tone: "accent" },
  approuvee: { label: "Approuvée", tone: "ok" },
  refusee: { label: "Refusée", tone: "danger" },
  confirmee: { label: "Confirmée", tone: "ok" },
  annulee: { label: "Annulée", tone: "muted" },
  ouverte: { label: "Ouverte", tone: "accent" },
  resolue: { label: "Résolue", tone: "ok" },
  // Statuts « calculés » d'une location confirmée (voir statutAffiche dans format.js).
  en_cours: { label: "En cours", tone: "info" },
  terminee: { label: "Terminée", tone: "neutre" },
};

export const ROLE_LABELS = { client: "Client", agence: "Agence", admin: "Administrateur" };

// Page d'arrivée après connexion, selon le rôle : son tableau de bord.
export const ROLE_HOME = { client: "/client", agence: "/agence", admin: "/admin" };

export const homeFor = (role) => ROLE_HOME[role] || "/accueil";

// Préfixe des pages « détail d'une réservation » selon le rôle.
export const BOOKING_BASE = { client: "/client/reservations", agence: "/agence/reservations", admin: "/admin/reservations" };

// Filtres de statut des réservations (pastilles), communs aux trois espaces.
export const FILTRES_RESERVATION = [
  { value: "", label: "Toutes", compteur: "tous" },
  { value: "en_attente", label: "En attente" },
  { value: "confirmee", label: "Confirmées" },
  { value: "annulee", label: "Annulées" },
  { value: "refusee", label: "Refusées" },
];
