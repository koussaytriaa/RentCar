import { notifier, notifierAdmins } from "./notify.js";
import { journaliser } from "./activity.js";

// Demandes de correction du profil (« photo de la pièce illisible »...).
// L'admin peut en envoyer à tout utilisateur, une agence seulement à ses clients
// (une réservation en attente ou confirmée sur une de ses voitures).
// Une seule demande en cours par compte : la plus récente remplace la précédente.

// Message envoyé dans le corps de la requête → texte nettoyé, ou null s'il est invalide.
export function lireMessageCorrection(body) {
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  return message.length >= 5 && message.length <= 500 ? message : null;
}
export const ERREUR_MESSAGE = "Le message doit faire entre 5 et 500 caractères.";

// Ce que le titulaire voit de la demande : le message, la date et qui la demande.
export const correctionPublique = (c) =>
  c?.message
    ? { message: c.message, date: c.date, auteur: { nom: c.auteur?.nom || "RentCar", role: c.auteur?.role || "admin" } }
    : null;

// Enregistre la demande sur le compte, prévient l'utilisateur et l'inscrit au journal.
// auteurNom : nom de l'admin ou de l'agence ; booking : réservation d'origine (agence).
export async function demanderCorrection(req, user, message, { auteurNom, booking } = {}) {
  user.correction = {
    message,
    date: new Date(),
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

// L'utilisateur indique avoir corrigé : on prévient celui qui a demandé
// (l'agence, sur la réservation concernée ; sinon les administrateurs).
export async function prevenirAuteur(user, correction) {
  const contenu = {
    type: "compte",
    titre: "Profil corrigé",
    message: `${user.nom} indique avoir fait la correction demandée.`,
  };
  if (correction.auteur?.role === "agence" && correction.auteur.id) {
    const lien = correction.booking ? `/agence/reservations/${correction.booking}` : "/agence/reservations";
    return notifier(correction.auteur.id, { ...contenu, lien });
  }
  return notifierAdmins({
    ...contenu,
    message: `${contenu.message} Vous pouvez revérifier son profil.`,
    lien: `/admin/utilisateurs?q=${encodeURIComponent(user.email)}`,
  });
}
