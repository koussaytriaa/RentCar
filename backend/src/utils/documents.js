import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { daysBetween } from "./validate.js";

// Fabrication des documents téléchargeables : reçu PDF, export PDF et export CSV.
// Les contrôleurs vérifient les droits, puis appellent ces fonctions avec `res`.

export const STATUTS = { en_attente: "En attente", confirmee: "Confirmée", annulee: "Annulée", refusee: "Refusée" };
const NUIT = "#020617";
const AMBRE = "#ffb23f";
const GRIS = "#4b5567";

// Les polices standard du PDF ne connaissent pas les espaces fines insécables
// qu'Intl utilise en français (« 1 250 ») : on les remplace par des espaces normales.
const propre = (texte) => String(texte ?? "").replace(/[  ]/g, " ");
const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const prix = (n) => propre(`${nombre.format(n)} DT`);
const dateFr = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const jour = (d) => propre(dateFr.format(new Date(d)));
const jourCourt = (d) => new Date(d).toISOString().slice(0, 10).split("-").reverse().join("/");

// Logo RentCar dessiné en vectoriel (mêmes formes que public/rentcar.svg).
function logo(doc, x, y, taille = 40) {
  const k = taille / 64;
  doc.save();
  doc.roundedRect(x, y, taille, taille, 14 * k).fill(NUIT);
  doc.polygon([x + 14 * k, y + 40 * k], [x + 26 * k, y + 22 * k], [x + 36 * k, y + 22 * k], [x + 24 * k, y + 40 * k]).fill(AMBRE);
  doc.fillOpacity(0.55).polygon([x + 30 * k, y + 40 * k], [x + 42 * k, y + 22 * k], [x + 50 * k, y + 22 * k], [x + 38 * k, y + 40 * k]).fill(AMBRE);
  doc.restore();
  doc.fillColor(NUIT).font("Helvetica-Bold").fontSize(20).text("RentCar", x + taille + 10, y + taille / 2 - 11);
}

// Envoie un fichier. Deux formes :
//  - le site (en-tête "Accept: application/json") reçoit { nom, type, contenu } avec le contenu en base64.
//    Les gestionnaires de téléchargement (IDM, FDM…) interceptent les réponses PDF/CSV même
//    demandées par fetch, ce qui coupe la requête dans le navigateur ; une réponse JSON, ils la laissent passer.
//  - les autres clients (curl, test) reçoivent le fichier brut, comme un téléchargement classique.
function envoyerFichier(res, contenu, type, nomFichier) {
  res.setHeader("Cache-Control", "no-store, private");
  if (res.req.get("Accept") === "application/json")
    return res.json({ nom: nomFichier, type, contenu: Buffer.from(contenu).toString("base64") });
  res.setHeader("Content-Type", type);
  res.setHeader("Content-Disposition", `attachment; filename="${nomFichier}"`);
  res.send(contenu);
}

// Termine le PDF et récupère ses octets en mémoire (quelques dizaines de Ko).
function finirPdf(doc) {
  return new Promise((resolve, reject) => {
    const morceaux = [];
    doc.on("data", (m) => morceaux.push(m));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);
    doc.end();
  });
}

async function envoyerPdf(res, doc, nomFichier) {
  envoyerFichier(res, await finirPdf(doc), "application/pdf", nomFichier);
}

// ---------- Reçu de réservation ----------

// booking doit être peuplé : car (marque, modele, ville, prixParJour, owner{nom, telephone}) et client (nom, email, telephone).
export async function envoyerRecu(res, booking) {
  const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `Reçu ${booking.numeroRecu}`, Author: "RentCar" } });
  const jours = daysBetween(booking.dateDebut, booking.dateFin);
  const car = booking.car || {};
  const agence = car.owner || {};
  const client = booking.client || {};
  const prixJour = jours > 0 ? booking.prixTotal / jours : car.prixParJour || 0;

  // QR code : résumé du reçu, lisible hors ligne par n'importe quel téléphone.
  const qr = await QRCode.toBuffer(
    [
      `RentCar - Reçu ${booking.numeroRecu}`,
      `Client : ${client.nom || "-"}`,
      `Voiture : ${car.marque || ""} ${car.modele || ""}`,
      `Du ${jourCourt(booking.dateDebut)} au ${jourCourt(booking.dateFin)} (${jours} j)`,
      `Total : ${prix(booking.prixTotal)}`,
      `Statut : ${STATUTS[booking.statut]}`,
    ].join("\n"),
    { margin: 1, width: 240, errorCorrectionLevel: "M" }
  );

  // En-tête
  logo(doc, 50, 45);
  doc.font("Helvetica-Bold").fontSize(18).fillColor(NUIT).text("Reçu de réservation", 300, 48, { width: 245, align: "right" });
  doc.font("Helvetica").fontSize(10).fillColor(GRIS)
    .text(`N° ${booking.numeroRecu}`, 300, 72, { width: 245, align: "right" })
    .text(`Émis le ${jour(new Date())}`, 300, 86, { width: 245, align: "right" });
  doc.moveTo(50, 115).lineTo(545, 115).lineWidth(2).strokeColor(AMBRE).stroke();

  // Client / Agence côte à côte
  const bloc = (titre, lignes, x) => {
    doc.font("Helvetica-Bold").fontSize(9).fillColor(GRIS).text(titre.toUpperCase(), x, 135, { characterSpacing: 1 });
    doc.font("Helvetica-Bold").fontSize(12).fillColor(NUIT).text(propre(lignes[0]), x, 150, { width: 230 });
    doc.font("Helvetica").fontSize(10).fillColor(GRIS);
    lignes.slice(1).filter(Boolean).forEach((l) => doc.text(propre(l), { width: 230 }));
  };
  bloc("Client", [client.nom || "Compte supprimé", client.email, client.telephone], 50);
  bloc("Agence", [agence.nom || "-", agence.telephone, car.ville && `Retrait : ${car.ville}`], 315);

  // Détail de la location
  let y = 240;
  doc.font("Helvetica-Bold").fontSize(9).fillColor(GRIS).text("DÉTAIL DE LA LOCATION", 50, y, { characterSpacing: 1 });
  y += 18;
  const lignes = [
    ["Voiture", `${car.marque || ""} ${car.modele || "Voiture supprimée"}`.trim()],
    ["Date de départ", jour(booking.dateDebut)],
    ["Date de retour", jour(booking.dateFin)],
    ["Nombre de jours", String(jours)],
    ["Prix par jour", prix(prixJour)],
    ["Statut", STATUTS[booking.statut]],
    ["Date de la demande", jour(booking.createdAt)],
  ];
  lignes.forEach(([k, v], i) => {
    if (i % 2 === 0) doc.rect(50, y - 5, 495, 24).fill("#f3f5f8");
    doc.font("Helvetica").fontSize(11).fillColor(GRIS).text(k, 62, y + 1);
    doc.font("Helvetica-Bold").fillColor(NUIT).text(propre(v), 250, y + 1, { width: 283, align: "right" });
    y += 24;
  });

  // Total
  y += 10;
  doc.roundedRect(50, y, 495, 46, 8).fill(NUIT);
  doc.font("Helvetica-Bold").fontSize(12).fillColor("#e8edf5").text("TOTAL", 66, y + 17);
  doc.fontSize(18).fillColor(AMBRE).text(prix(booking.prixTotal), 250, y + 13, { width: 279, align: "right" });

  // QR code + mention
  y += 76;
  doc.image(qr, 50, y, { width: 110 });
  doc.font("Helvetica-Bold").fontSize(11).fillColor(NUIT).text("Présentez ce reçu à l'agence", 180, y + 18);
  doc.font("Helvetica").fontSize(10).fillColor(GRIS).text(
    "Le QR code reprend le numéro du reçu, le client, la voiture, les dates et le montant. " +
      "Munissez-vous de votre carte d'identité et de votre permis de conduire le jour du retrait.",
    180, y + 36, { width: 365 }
  );

  doc.font("Helvetica").fontSize(8).fillColor(GRIS)
    .text("RentCar - Plateforme de location de voitures en Tunisie. Document généré automatiquement.", 50, 780, { width: 495, align: "center" });

  await envoyerPdf(res, doc, `recu-${booking.numeroRecu}.pdf`);
}

// ---------- Exports de réservations ----------

// Colonnes communes au CSV et au PDF. bookings peuplés : car (marque, modele, ville) et client (nom, email).
const COLONNES = [
  ["N° reçu", (b) => b.numeroRecu || ""],
  ["Demande", (b) => jourCourt(b.createdAt)],
  ["Client", (b) => b.client?.nom || "Compte supprimé"],
  ["E-mail", (b) => b.client?.email || ""],
  ["Voiture", (b) => (b.car ? `${b.car.marque} ${b.car.modele}` : "Voiture supprimée")],
  ["Ville", (b) => b.car?.ville || ""],
  ["Départ", (b) => jourCourt(b.dateDebut)],
  ["Retour", (b) => jourCourt(b.dateFin)],
  ["Jours", (b) => String(daysBetween(b.dateDebut, b.dateFin))],
  ["Total (DT)", (b) => String(b.prixTotal)],
  ["Statut", (b) => STATUTS[b.statut]],
];

// CSV pour Excel en français : séparateur ";" et BOM UTF-8 (sinon les accents sont cassés).
// Une cellule qui commence par = + - @ est préfixée d'une apostrophe : Excel ne
// l'exécutera pas comme une formule (injection de formule CSV).
export function envoyerCsv(res, bookings, nomFichier) {
  const cellule = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lignes = [COLONNES.map(([titre]) => titre), ...bookings.map((b) => COLONNES.map(([, f]) => f(b)))];
  const csv = "﻿" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n");
  envoyerFichier(res, csv, "text/csv; charset=utf-8", nomFichier);
}

// PDF paysage : tableau des réservations, réparti sur plusieurs pages si besoin.
export async function envoyerExportPdf(res, bookings, { titre, sousTitre, nomFichier }) {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36, info: { Title: titre, Author: "RentCar" } });
  const largeurs = [122, 58, 112, 0, 128, 66, 58, 58, 38, 62, 68]; // 0 = colonne e-mail omise dans le PDF (total 770)
  const cols = COLONNES.map((c, i) => [...c, largeurs[i]]).filter((c) => c[2] > 0);
  const total = bookings.filter((b) => b.statut === "confirmee").reduce((s, b) => s + b.prixTotal, 0);

  const entete = () => {
    logo(doc, 36, 30, 32);
    doc.font("Helvetica-Bold").fontSize(15).fillColor(NUIT).text(propre(titre), 300, 32, { width: 506, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(propre(sousTitre), 300, 52, { width: 506, align: "right" });
    let x = 36;
    const y = 82;
    doc.rect(36, y, 770, 20).fill(NUIT);
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#e8edf5");
    cols.forEach(([t, , w]) => {
      doc.text(t, x + 4, y + 6, { width: w - 8, lineBreak: false });
      x += w;
    });
    return y + 20;
  };

  let y = entete();
  bookings.forEach((b, i) => {
    if (y > 545) {
      doc.addPage();
      y = entete();
    }
    if (i % 2 === 0) doc.rect(36, y, 770, 18).fill("#f3f5f8");
    let x = 36;
    doc.font("Helvetica").fontSize(8.5).fillColor(NUIT);
    cols.forEach(([, f, w]) => {
      // height + ellipsis : une seule ligne par cellule, coupée par « … » si trop longue.
      doc.text(propre(f(b)), x + 4, y + 5, { width: w - 8, height: 10, ellipsis: true });
      x += w;
    });
    y += 18;
  });

  if (bookings.length === 0)
    doc.font("Helvetica").fontSize(11).fillColor(GRIS).text("Aucune réservation pour ces critères.", 36, y + 20);

  doc.font("Helvetica-Bold").fontSize(10).fillColor(NUIT)
    .text(`${bookings.length} réservation(s) - chiffre d'affaires confirmé : ${prix(total)}`, 36, Math.min(y + 14, 560));

  await envoyerPdf(res, doc, nomFichier);
}
