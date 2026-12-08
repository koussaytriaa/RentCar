import Booking from "../models/Booking.js";
import { daysBetween } from "../utils/validate.js";
import { jour, prix, STATUTS } from "../utils/documents.js";
import { signatureValide } from "../utils/verification.js";

// GET /api/recus/verifier/:numero?c=<signature>  (public, ouvert par le QR code du reçu)
// Renvoie une petite page HTML lisible sur téléphone : « Reçu authentique » avec le détail
// tiré de la base (pas du QR), ou « Reçu non reconnu ».

const echapper = (texte) =>
  String(texte ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// « Yasmine Ben Ali » → « Yasmine B. » : la page est publique, le nom complet n'y est pas utile.
const nomMasque = (nom) => {
  const [prenom, ...reste] = String(nom || "").trim().split(/\s+/);
  if (!prenom) return "Compte supprimé";
  return reste.length ? `${prenom} ${reste[0][0].toUpperCase()}.` : prenom;
};

const ETATS = {
  authentique: { couleur: "#16a34a", fond: "#dcfce7", titre: "Reçu authentique", texte: "Ce reçu a bien été émis par RentCar et la réservation est confirmée." },
  plusValable: { couleur: "#d97706", fond: "#fef3c7", titre: "Reçu plus valable", texte: "Ce reçu a été émis par RentCar, mais la réservation n'est plus confirmée." },
  inconnu: { couleur: "#dc2626", fond: "#fee2e2", titre: "Reçu non reconnu", texte: "Ce QR code n'a pas été émis par RentCar ou il a été modifié. Ne vous fiez pas à ce reçu." },
};

const ICONES = {
  authentique: '<path d="M5 12.5l4.5 4.5L19 7.5" />',
  plusValable: '<path d="M12 7v6M12 16.5v.5" />',
  inconnu: '<path d="M7 7l10 10M17 7L7 17" />',
};

function page(etat, lignes = []) {
  const e = ETATS[etat];
  const detail = lignes.length
    ? `<dl>${lignes.map(([k, v]) => `<div><dt>${echapper(k)}</dt><dd>${echapper(v)}</dd></div>`).join("")}</dl>`
    : "";
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${e.titre} – RentCar</title>
<style>
  *{box-sizing:border-box;margin:0}
  body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#eef1f5;color:#020617;min-height:100vh;padding:24px 16px}
  main{max-width:440px;margin:0 auto}
  header{display:flex;align-items:center;gap:10px;margin-bottom:20px;font-weight:800;font-size:20px}
  .carte{background:#fff;border-radius:20px;padding:24px;box-shadow:0 10px 30px -18px rgb(2 6 23/.35)}
  .etat{display:flex;gap:14px;align-items:flex-start;padding:16px;border-radius:14px;background:${e.fond}}
  .etat svg{flex:none;width:40px;height:40px;border-radius:50%;background:${e.couleur};padding:8px;stroke:#fff;stroke-width:3;fill:none;stroke-linecap:round;stroke-linejoin:round}
  h1{font-size:20px;color:${e.couleur};margin-bottom:4px}
  .etat p{font-size:15px;line-height:1.45;color:#1e293b}
  dl{margin-top:18px}
  dl div{display:flex;justify-content:space-between;gap:16px;padding:11px 0;border-top:1px solid #e2e8f0;font-size:15px}
  dt{color:#4b5567}
  dd{font-weight:650;text-align:right}
  footer{margin-top:16px;font-size:13px;color:#4b5567;text-align:center;line-height:1.5}
</style>
</head>
<body>
<main>
  <header>
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#020617"/><path d="M14 40 26 22h10L24 40Z" fill="#ffb23f"/><path d="M30 40 42 22h8L38 40Z" fill="#ffb23f" fill-opacity=".55"/></svg>
    RentCar
  </header>
  <div class="carte">
    <div class="etat"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[etat]}</svg><div><h1>${e.titre}</h1><p>${e.texte}</p></div></div>
    ${detail}
  </div>
  <footer>Vérifié le ${echapper(jour(new Date()))}.<br>Les informations viennent de la base RentCar, pas du QR code.</footer>
</main>
</body>
</html>`;
}

export const verifierRecu = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.type("html");
  try {
    const numero = String(req.params.numero || "");
    if (!signatureValide(numero, req.query.c)) return res.status(404).send(page("inconnu"));

    const booking = await Booking.findOne({ numeroRecu: numero })
      .populate({ path: "car", select: "marque modele ville owner", populate: { path: "owner", select: "nom" } })
      .populate("client", "nom")
      .lean();
    if (!booking) return res.status(404).send(page("inconnu"));

    const car = booking.car || {};
    const lignes = [
      ["N° de reçu", numero],
      ["Statut", STATUTS[booking.statut] || booking.statut],
      ["Client", nomMasque(booking.client?.nom)],
      ["Voiture", `${car.marque || ""} ${car.modele || "Voiture supprimée"}`.trim()],
      ["Agence", car.owner?.nom || "-"],
      ["Retrait", car.ville || "-"],
      ["Du", jour(booking.dateDebut)],
      ["Au", jour(booking.dateFin)],
      ["Durée", `${daysBetween(booking.dateDebut, booking.dateFin)} jour(s)`],
      ["Total", prix(booking.prixTotal)],
    ];
    res.send(page(booking.statut === "confirmee" ? "authentique" : "plusValable", lignes));
  } catch (err) {
    console.error(err);
    res.status(500).send(page("inconnu"));
  }
};
