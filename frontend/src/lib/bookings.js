import toast from "react-hot-toast";
import { aujourdhui } from "./format";
import { telecharger } from "./api";

// Règles d'affichage des actions sur une réservation (le serveur les vérifie aussi).

const debutDuJour = () => new Date(`${aujourdhui()}T00:00:00Z`);

// Client : une demande en attente s'annule toujours ; une location confirmée, avant le départ.
export const peutAnnuler = (b) =>
  b.statut === "en_attente" || (b.statut === "confirmee" && new Date(b.dateDebut) >= debutDuJour());

// Client : avis possible une fois la voiture rendue (location confirmée, retour passé).
export const estTerminee = (b) => b.statut === "confirmee" && new Date(b.dateFin) <= debutDuJour();

// Reçu PDF : réservation confirmée.
export const aUnRecu = (b) => b.statut === "confirmee";

const LIBELLES = {
  en_attente: "Demande envoyée",
  confirmee: "Réservation confirmée",
  refusee: "Demande refusée",
  annulee: "Réservation annulée",
};
const AUTEURS = { client: "par le client", agence: "par l'agence", admin: "par l'administrateur", systeme: "" };

// Étapes de la chronologie d'une réservation (page détail) :
// les changements de statut enregistrés, puis le départ et le retour pour une location confirmée.
// → [{ titre, date, detail, etat: "fait" | "a_venir", tone }]
export function chronologie(b) {
  // Réservations d'avant l'ajout de l'historique : reconstituées à partir des dates.
  const historique = b.historique?.length
    ? b.historique
    : [
        { statut: "en_attente", date: b.createdAt },
        ...(b.statut !== "en_attente" ? [{ statut: b.statut, date: b.updatedAt }] : []),
      ];

  const etapes = historique.map((h) => ({
    titre: LIBELLES[h.statut],
    date: h.date,
    detail: AUTEURS[h.par] || "",
    etat: "fait",
    tone: h.statut === "refusee" || h.statut === "annulee" ? "danger" : h.statut === "confirmee" ? "ok" : "accent",
    jour: false,
  }));

  if (b.statut === "en_attente")
    etapes.push({ titre: "Réponse de l'agence", detail: "En attente", etat: "a_venir", tone: "muted" });

  if (b.statut === "confirmee") {
    const auj = debutDuJour();
    etapes.push(
      { titre: "Départ : retrait de la voiture", date: b.dateDebut, etat: new Date(b.dateDebut) <= auj ? "fait" : "a_venir", tone: "info", jour: true },
      { titre: "Retour de la voiture", date: b.dateFin, etat: new Date(b.dateFin) <= auj ? "fait" : "a_venir", tone: "info", jour: true }
    );
  }
  return etapes;
}

// Télécharge le reçu PDF (erreur affichée dans un toast).
export const telechargerRecu = (b) =>
  telecharger(`/bookings/${b._id}/receipt`, `recu-${b.numeroRecu || b._id}.pdf`).catch((e) => toast.error(e.message));
