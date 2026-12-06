// Libellés d'interface. Les listes de choix (carburants, boîtes, villes) viennent de
// l'API : GET /api/cars/options, pour ne pas les dupliquer.

export const STATUTS = {
  en_attente: { label: "En attente", tone: "accent" },
  approuvee: { label: "Approuvée", tone: "ok" },
  refusee: { label: "Refusée", tone: "danger" },
  confirmee: { label: "Confirmée", tone: "ok" },
  annulee: { label: "Annulée", tone: "muted" },
  ouverte: { label: "Ouverte", tone: "accent" },
  resolue: { label: "Résolue", tone: "ok" },
};

export const ROLE_LABELS = { client: "Client", agence: "Agence", admin: "Administrateur" };

// Page d'arrivée après connexion, selon le rôle.
export const ROLE_HOME = { client: "/accueil", agence: "/agence", admin: "/dashboard" };

export const homeFor = (role) => ROLE_HOME[role] || "/accueil";
