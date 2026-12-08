// Les dates de location sont des jours calendaires stockés à minuit UTC :
// on les affiche donc toujours en UTC pour ne pas décaler d'un jour.

const DAY_MS = 24 * 60 * 60 * 1000;

const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const dateLongue = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

export const formatNombre = (n) => nombre.format(n);
export const formatPrix = (n) => `${nombre.format(n)} DT`;
export const formatDate = (d) => dateLongue.format(new Date(d));

export function formatPeriode(debut, fin) {
  const memeAnnee = new Date(debut).getUTCFullYear() === new Date(fin).getUTCFullYear();
  return `${memeAnnee ? dateCourte.format(new Date(debut)) : formatDate(debut)} – ${formatDate(fin)}`;
}

// "2026-12-20", "2026-12-23" → 3 (le jour du retour n'est pas facturé).
export const joursEntre = (debut, fin) => Math.round((new Date(fin) - new Date(debut)) / DAY_MS);

export const pluriel = (n, mot, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

// Date du jour au format des <input type="date"> (fuseau local).
export function aujourdhui() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

// Vrai pour une date "AAAA-MM-JJ" réelle (une saisie ou un lien modifié peut contenir n'importe quoi).
export const estDateIso = (s) =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime());

// Ajoute n jours ; "" si la date n'est pas valide (évite un RangeError pendant le rendu).
export function ajouterJours(iso, n) {
  if (!estDateIso(iso)) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Chevauchement de deux périodes [debut, fin[ (même règle que l'API).
export const chevauche = (debutA, finA, debutB, finB) =>
  new Date(debutA) < new Date(finB) && new Date(finA) > new Date(debutB);

// ---------- Tableaux de bord ----------

const dateHeure = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const relatif = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

// Date + heure dans le fuseau du navigateur (création d'un compte, d'une notification...).
export const formatDateHeure = (d) => dateHeure.format(new Date(d));

// "il y a 3 heures", "hier", "il y a 2 mois".
export function formatRelatif(d) {
  const secondes = (new Date(d).getTime() - Date.now()) / 1000;
  const unites = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unite, s] of unites) if (Math.abs(secondes) >= s) return relatif.format(Math.round(secondes / s), unite);
  return "à l'instant";
}

// Statut affiché d'une réservation : une location confirmée devient « en cours »
// pendant la location, puis « terminée » après le jour du retour.
export function statutAffiche(booking) {
  if (booking.statut !== "confirmee") return booking.statut;
  const auj = new Date(`${aujourdhui()}T00:00:00Z`);
  if (new Date(booking.dateFin) <= auj) return "terminee";
  if (new Date(booking.dateDebut) <= auj) return "en_cours";
  return "confirmee";
}

// Évolution en % entre deux valeurs (null si la base est 0 : pas de pourcentage honnête).
export const evolution = (actuel, precedent) => (precedent > 0 ? Math.round(((actuel - precedent) / precedent) * 100) : null);
