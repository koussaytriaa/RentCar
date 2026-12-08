import { notifier, notifierAdmins } from "./notify.js";
import { journaliser } from "./activity.js";

// Demandes de correction du profil (« photo de la pièce illisible »...).
// L'admin peut en envoyer à tout utilisateur, une agence seulement à ses clients
// (une réservation en attente ou confirmée sur une de ses voitures).
// Une seule demande en cours par compte : la plus récente remplace la précédente.
//
// Cycle :
//   « demandee »  : l'utilisateur doit modifier son profil (chaque modification est notée) ;
//   « a_verifier » : il indique avoir corrigé → celui qui a demandé vérifie, puis
//                    valide (la demande disparaît) ou redemande (retour à « demandee »).
// L'utilisateur ne peut donc pas clore la demande seul, ni sans avoir rien modifié.

// Message envoyé dans le corps de la requête → texte nettoyé, ou null s'il est invalide.
export function lireMessageCorrection(body) {
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  return message.length >= 5 && message.length <= 500 ? message : null;
}
export const ERREUR_MESSAGE = "Le message doit faire entre 5 et 500 caractères.";

// Une demande sans statut vient d'avant ce cycle : elle attend l'utilisateur.
export const statutCorrection = (c) => (c?.message ? c.statut || "demandee" : null);

// Ce que le titulaire voit de la demande (sans identifiant de l'auteur).
export const correctionPublique = (c) =>
  c?.message
    ? {
        message: c.message,
        date: c.date,
        statut: statutCorrection(c),
        changements: c.changements || [],
        faiteLe: c.faiteLe || null,
        relances: c.relances || 0,
        auteur: { nom: c.auteur?.nom || "RentCar", role: c.auteur?.role || "admin" },
      }
    : null;

// Lien vers l'endroit où l'auteur vérifie : la réservation (agence) ou la fiche (admin).
const lienAuteur = (user, c) =>
  c.auteur?.role === "agence"
    ? c.booking
      ? `/agence/reservations/${c.booking}`
      : "/agence/reservations"
    : `/admin/utilisateurs?q=${encodeURIComponent(user.email)}`;

// Prévient celui qui a fait la demande : l'agence, sinon les administrateurs.
function prevenirAuteur(user, c, contenu) {
  const notification = { type: "compte", lien: lienAuteur(user, c), ...contenu };
  if (c.auteur?.role === "agence" && c.auteur.id) return notifier(c.auteur.id, notification);
  return notifierAdmins(notification);
}

// Enregistre la demande sur le compte, prévient l'utilisateur et l'inscrit au journal.
// auteurNom : nom de l'admin ou de l'agence ; booking : réservation d'origine (agence).
export async function demanderCorrection(req, user, message, { auteurNom, booking } = {}) {
  user.correction = {
    message,
    date: new Date(),
    statut: "demandee",
    changements: [],
    auteur: { id: req.user.id, nom: auteurNom, role: req.user.role },
    booking,
  };
  await user.save();

  const qui = req.user.role === "agence" ? `L'agence ${auteurNom}` : "L'équipe RentCar";
  await notifier(user._id, { type: "compte", titre: "Votre profil doit être corrigé", message: `${qui} : ${message}`, lien: "/profil" });
  await journaliser(req, "compte.correction", `a demandé une correction du profil de ${user.nom} : « ${message.slice(0, 150)} »`, {
    type: "user",
    id: user._id,
  });
}

// Appelé à chaque modification du profil : note ce qui a changé pendant qu'une demande est ouverte.
// libelles : ex. ["Téléphone", "Pièce d'identité"]. N'enregistre rien (le contrôleur fait user.save()).
export function noterChangements(user, libelles) {
  if (!user.correction?.message || libelles.length === 0) return;
  const deja = new Set(user.correction.changements || []);
  libelles.forEach((l) => deja.add(l));
  user.correction.changements = [...deja];
}

// L'utilisateur indique avoir corrigé. Renvoie un message d'erreur, ou null si c'est bon.
export async function signalerCorrectionFaite(req, user) {
  const c = user.correction;
  const statut = statutCorrection(c);
  if (!statut) return "Aucune correction demandée.";
  if (statut === "a_verifier") return "Votre correction est déjà en cours de vérification.";
  if (!c.changements?.length)
    return "Vous n'avez encore rien modifié depuis la demande. Corrigez votre profil, puis réessayez.";

  c.statut = "a_verifier";
  c.faiteLe = new Date();
  await user.save();
  await journaliser(req, "profil.correction_faite", `indique avoir corrigé son profil (${c.changements.join(", ")})`, { type: "user", id: user._id });
  await prevenirAuteur(user, c, {
    titre: "Correction à vérifier",
    message: `${user.nom} indique avoir corrigé son profil (modifié : ${c.changements.join(", ")}). Vérifiez avant de valider.`,
  });
  return null;
}

// L'auteur de la demande (ou un admin) valide : la demande disparaît.
export async function validerCorrection(req, user) {
  const c = user.correction;
  user.correction = undefined;
  await user.save();
  await notifier(user._id, {
    type: "compte",
    titre: "Correction validée",
    message: `${c.auteur?.role === "agence" ? `L'agence ${c.auteur.nom}` : "L'équipe RentCar"} a vérifié et validé votre correction.`,
    lien: "/profil",
  });
  await journaliser(req, "compte.correction_validee", `a validé la correction du profil de ${user.nom}`, { type: "user", id: user._id });
}

// L'auteur de la demande (ou un admin) n'est pas satisfait : nouvelle demande, l'utilisateur recommence.
export async function redemanderCorrection(req, user, message) {
  const c = user.correction;
  c.message = message;
  c.date = new Date();
  c.statut = "demandee";
  c.changements = [];
  c.faiteLe = undefined;
  c.relances = (c.relances || 0) + 1;
  await user.save();
  const qui = c.auteur?.role === "agence" ? `L'agence ${c.auteur.nom}` : "L'équipe RentCar";
  await notifier(user._id, { type: "compte", titre: "Correction refusée", message: `${qui} : ${message}`, lien: "/profil" });
  await journaliser(req, "compte.correction_refusee", `a refusé la correction du profil de ${user.nom} : « ${message.slice(0, 150)} »`, {
    type: "user",
    id: user._id,
  });
}
