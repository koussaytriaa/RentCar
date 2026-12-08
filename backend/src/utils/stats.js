import Booking from "../models/Booking.js";
import User from "../models/User.js";

export const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// Les n mois qui finissent par le mois courant (ou les 12 mois d'une année donnée).
// → [{ annee, mois (1-12), label: "déc. 26", debut: Date }]
export function listeMois({ n = 6, annee } = {}) {
  const now = new Date();
  const depart = annee ? new Date(Date.UTC(annee, 0, 1)) : new Date(Date.UTC(now.getFullYear(), now.getMonth() - (n - 1), 1));
  const total = annee ? 12 : n;
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(Date.UTC(depart.getUTCFullYear(), depart.getUTCMonth() + i, 1));
    const a = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    return { annee: a, mois: m, label: `${MOIS[m - 1]} ${String(a).slice(2)}`, debut: d };
  });
}

// Regroupe une collection par mois d'un champ date : [{ _id: { annee, mois }, n, total }].
const parMois = (Model, match, champDate, somme) =>
  Model.aggregate([
    { $match: match },
    {
      $group: {
        _id: { annee: { $year: `$${champDate}` }, mois: { $month: `$${champDate}` } },
        n: { $sum: 1 },
        total: { $sum: somme ? `$${somme}` : 0 },
      },
    },
  ]);

// Série mensuelle pour les graphiques :
//   demandes     = réservations créées ce mois-là (toutes, quel que soit le statut) ;
//   locations    = locations confirmées dont le départ tombe ce mois-là ;
//   revenu       = chiffre d'affaires de ces locations confirmées ;
//   inscriptions = nouveaux comptes (seulement si avecInscriptions).
// `filtre` restreint les réservations (ex. { car: { $in: idsDeMesVoitures } } pour une agence).
export async function serieMensuelle({ filtre = {}, n = 6, annee, avecInscriptions = false } = {}) {
  const mois = listeMois({ n, annee });
  const debut = mois[0].debut;
  const fin = new Date(Date.UTC(mois.at(-1).annee, mois.at(-1).mois, 1));
  const periode = (champ) => ({ [champ]: { $gte: debut, $lt: fin } });

  const [demandes, confirmees, inscriptions] = await Promise.all([
    parMois(Booking, { ...filtre, ...periode("createdAt") }, "createdAt"),
    parMois(Booking, { ...filtre, statut: "confirmee", ...periode("dateDebut") }, "dateDebut", "prixTotal"),
    avecInscriptions ? parMois(User, periode("createdAt"), "createdAt") : [],
  ]);

  const trouver = (rows, m) => rows.find((r) => r._id.annee === m.annee && r._id.mois === m.mois);
  return mois.map((m) => ({
    mois: m.label,
    demandes: trouver(demandes, m)?.n || 0,
    locations: trouver(confirmees, m)?.n || 0,
    revenu: trouver(confirmees, m)?.total || 0,
    ...(avecInscriptions && { inscriptions: trouver(inscriptions, m)?.n || 0 }),
  }));
}

// Somme des locations confirmées dont le départ est dans [debut, fin[.
export async function revenuEntre(filtre, debut, fin) {
  const [r] = await Booking.aggregate([
    { $match: { ...filtre, statut: "confirmee", dateDebut: { $gte: debut, $lt: fin } } },
    { $group: { _id: null, total: { $sum: "$prixTotal" }, n: { $sum: 1 } } },
  ]);
  return { total: r?.total || 0, n: r?.n || 0 };
}
