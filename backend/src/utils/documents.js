import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { daysBetween, today } from "./validate.js";
import { masquerCin } from "./cin.js";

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

// ---------- Historique d'un client (admin : tout ; agence : ses réservations) ----------

const X0 = 50; // marge gauche
const LARGEUR = 495; // largeur utile d'une page A4 portrait
const BAS = 770; // au-delà, on passe à la page suivante (le pied de page est en dessous)
const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis" });

// Statut lu par un humain : une location confirmée dont le retour est passé est « Terminée ».
const statutLisible = (b) => (b.statut === "confirmee" && new Date(b.dateFin) <= today() ? "Terminée" : STATUTS[b.statut]);
const voiture = (car) => (car ? `${car.marque} ${car.modele}` : "Voiture supprimée");

// Saute à une nouvelle page si `hauteur` ne tient plus ; renvoie le y où écrire.
function place(doc, y, hauteur) {
  if (y + hauteur <= BAS) return y;
  doc.addPage();
  return 50;
}

function titreSection(doc, y, titre, detail = "") {
  y = place(doc, y, 70); // un titre n'est jamais seul en bas de page
  doc.font("Helvetica-Bold").fontSize(11).fillColor(NUIT).text(titre, X0, y, { lineBreak: false });
  if (detail) doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(propre(detail), X0, y + 1, { width: LARGEUR, align: "right" });
  return y + 20;
}

// Tableau à hauteur de ligne variable (les commentaires peuvent être longs).
// colonnes : [{ titre, largeur, valeur: (ligne) => texte, align? }] ; l'en-tête est répété à chaque page.
function tableau(doc, y, colonnes, lignes, vide) {
  if (lignes.length === 0) {
    doc.font("Helvetica").fontSize(10).fillColor(GRIS).text(vide, X0, y);
    return y + 30;
  }
  const entete = (yEntete) => {
    doc.rect(X0, yEntete, LARGEUR, 20).fill(NUIT);
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#e8edf5");
    let x = X0;
    for (const c of colonnes) {
      doc.text(c.titre, x + 5, yEntete + 6, { width: c.largeur - 10, align: c.align || "left", lineBreak: false });
      x += c.largeur;
    }
    return yEntete + 20;
  };

  y = entete(place(doc, y, 44));
  lignes.forEach((ligne, i) => {
    doc.font("Helvetica").fontSize(8.5);
    const textes = colonnes.map((c) => propre(c.valeur(ligne)));
    const hauteur = Math.max(18, ...textes.map((t, k) => doc.heightOfString(t, { width: colonnes[k].largeur - 10 }) + 9));
    if (y + hauteur > BAS) {
      doc.addPage();
      y = entete(50);
    }
    if (i % 2 === 0) doc.rect(X0, y, LARGEUR, hauteur).fill("#f3f5f8");
    doc.font("Helvetica").fontSize(8.5).fillColor(NUIT);
    let x = X0;
    textes.forEach((t, k) => {
      doc.text(t, x + 5, y + 5, { width: colonnes[k].largeur - 10, align: colonnes[k].align || "left" });
      x += colonnes[k].largeur;
    });
    y += hauteur;
  });
  return y + 24;
}

// Ligne « libellé ........ valeur » du bloc identité (deux colonnes).
function identite(doc, y, lignes) {
  const demi = (LARGEUR - 20) / 2;
  lignes.forEach(([k, v], i) => {
    const x = X0 + (i % 2) * (demi + 20);
    const yLigne = y + Math.floor(i / 2) * 22;
    doc.moveTo(x, yLigne + 18).lineTo(x + demi, yLigne + 18).lineWidth(0.5).strokeColor("#dfe3ea").stroke();
    doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(k, x, yLigne + 4, { lineBreak: false });
    doc.font("Helvetica-Bold").fontSize(9).fillColor(NUIT).text(propre(v || "-"), x + 90, yLigne + 4, { width: demi - 90, align: "right", lineBreak: false, ellipsis: true });
  });
  return y + Math.ceil(lignes.length / 2) * 22 + 18;
}

// Quatre chiffres clés en tuiles.
function tuiles(doc, y, chiffres) {
  const w = (LARGEUR - 30) / 4;
  chiffres.forEach(([label, valeur], i) => {
    const x = X0 + i * (w + 10);
    doc.roundedRect(x, y, w, 54, 6).fill("#f3f5f8");
    doc.font("Helvetica").fontSize(8.5).fillColor(GRIS).text(label, x + 10, y + 10, { width: w - 20, lineBreak: false });
    doc.font("Helvetica-Bold").fontSize(15).fillColor(NUIT).text(propre(valeur), x + 10, y + 26, { width: w - 20, lineBreak: false });
  });
  return y + 74;
}

// Début commun aux historiques : document A4, en-tête, nom et e-mail du compte.
function debutHistorique(user, titre, etabliPar) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 50,
    bufferPages: true, // pour numéroter les pages à la fin (« Page 2 / 3 »)
    info: { Title: `${titre} - ${user.nom}`, Author: "RentCar" },
  });
  logo(doc, X0, 45);
  doc.font("Helvetica-Bold").fontSize(18).fillColor(NUIT).text(titre, 300, 48, { width: 245, align: "right" });
  doc.font("Helvetica").fontSize(10).fillColor(GRIS)
    .text(`Généré le ${propre(dateHeure.format(new Date()))}`, 300, 72, { width: 245, align: "right" })
    .text(etabliPar, 300, 86, { width: 245, align: "right" });
  doc.moveTo(X0, 115).lineTo(545, 115).lineWidth(2).strokeColor(AMBRE).stroke();
  doc.font("Helvetica-Bold").fontSize(16).fillColor(NUIT).text(propre(user.nom), X0, 132);
  doc.font("Helvetica").fontSize(10).fillColor(GRIS).text(propre(user.email), X0, 153);
  return doc;
}

// Pied de page sur chaque page (confidentialité + numéro), puis envoi.
// « Yasmine Ben Ali » → historique-yasmine-ben-ali-2026-12-08.pdf
async function finHistorique(res, doc, user) {
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(pages.start + i);
    doc.page.margins.bottom = 0; // écrire sous la marge sans créer de page
    doc.moveTo(X0, 795).lineTo(545, 795).lineWidth(0.5).strokeColor("#dfe3ea").stroke();
    doc.font("Helvetica").fontSize(8).fillColor(GRIS)
      .text(propre(`Historique de ${user.nom} - document confidentiel, usage interne`), X0, 802, { width: 400, lineBreak: false })
      .text(`Page ${i + 1} / ${pages.count}`, 445, 802, { width: 100, align: "right", lineBreak: false });
  }
  const slug = user.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await envoyerPdf(res, doc, `historique-${slug || "compte"}-${today().toISOString().slice(0, 10)}.pdf`);
}

const etatCompte = (u) => (u.suspendu ? "Suspendu" : u.verified ? "Vérifié" : u.profileComplete ? "À vérifier" : "Profil incomplet");

// Journal d'un compte : ce qu'il a fait et ce qui a été fait sur lui (60 dernières lignes).
function sectionJournal(doc, y, journal) {
  y = titreSection(doc, y, "Activité du compte", journal.length >= 60 ? "60 dernières actions" : "");
  return tableau(doc, y, [
    { titre: "Date", largeur: 85, valeur: (l) => dateHeure.format(l.createdAt) },
    { titre: "Par", largeur: 110, valeur: (l) => l.nomActeur },
    { titre: "Action", largeur: 300, valeur: (l) => l.description },
  ], journal, "Aucune activité enregistrée.");
}

// client : User (+cin) ; bookings peuplés (car + car.owner.nom) ; avis peuplés (car) ;
// reclamations peuplées (booking.car) et journal : admin seulement.
// agence : { nom } quand c'est une agence qui télécharge → vue limitée et CIN masqué.
export async function envoyerHistorique(res, { client, bookings, avis, reclamations = [], journal = [], agence = null }) {
  const doc = debutHistorique(client, "Historique client", agence ? `Établi par ${agence.nom}` : "Établi par l'administration RentCar");
  const lignes = [
    ["Téléphone", client.telephone],
    ["CIN", agence ? masquerCin(client.cin) : client.cin],
    ["Client depuis", jour(client.createdAt)],
    ["Compte", etatCompte(client)],
  ];
  if (!agence) {
    lignes.push(["Adresse", client.adresse]);
    lignes.push(["Correction en cours", client.correction?.message ? `Oui, depuis le ${jourCourt(client.correction.date)}` : "Non"]);
  }
  let y = identite(doc, 178, lignes);

  // Chiffres clés
  const confirmees = bookings.filter((b) => b.statut === "confirmee");
  const terminees = confirmees.filter((b) => new Date(b.dateFin) <= today()).length;
  const compte = (statut) => bookings.filter((b) => b.statut === statut).length;
  y = tuiles(doc, y, [
    ["Réservations", String(bookings.length)],
    ["Locations confirmées", `${confirmees.length}${terminees ? ` (${terminees} term.)` : ""}`],
    [agence ? "Chiffre d'affaires" : "Montant total", prix(confirmees.reduce((s, b) => s + b.prixTotal, 0))],
    ["Annulées / refusées", `${compte("annulee")} / ${compte("refusee")}`],
  ]);

  // Réservations
  y = titreSection(doc, y, "Réservations", agence ? `Sur les voitures de ${agence.nom} uniquement` : "Toutes agences");
  const colsResa = agence
    ? [
        { titre: "Demande", largeur: 58, valeur: (b) => jourCourt(b.createdAt) },
        { titre: "N° reçu", largeur: 100, valeur: (b) => b.numeroRecu || "-" },
        { titre: "Voiture", largeur: 100, valeur: (b) => voiture(b.car) },
        { titre: "Période", largeur: 115, valeur: (b) => `${jourCourt(b.dateDebut)} - ${jourCourt(b.dateFin)}` },
        { titre: "Total", largeur: 62, valeur: (b) => prix(b.prixTotal), align: "right" },
        { titre: "Statut", largeur: 60, valeur: statutLisible },
      ]
    : [
        { titre: "Demande", largeur: 58, valeur: (b) => jourCourt(b.createdAt) },
        { titre: "Voiture", largeur: 100, valeur: (b) => voiture(b.car) },
        { titre: "Agence", largeur: 90, valeur: (b) => b.car?.owner?.nom || "-" },
        { titre: "Période", largeur: 115, valeur: (b) => `${jourCourt(b.dateDebut)} - ${jourCourt(b.dateFin)}` },
        { titre: "Total", largeur: 72, valeur: (b) => prix(b.prixTotal), align: "right" },
        { titre: "Statut", largeur: 60, valeur: statutLisible },
      ];
  y = tableau(doc, y, colsResa, bookings, "Aucune réservation.");

  // Avis
  y = titreSection(doc, y, "Avis publiés", avis.length ? `Note moyenne : ${(avis.reduce((s, a) => s + a.note, 0) / avis.length).toFixed(1).replace(".", ",")} / 5` : "");
  y = tableau(doc, y, [
    { titre: "Date", largeur: 62, valeur: (a) => jourCourt(a.createdAt) },
    { titre: "Voiture", largeur: 110, valeur: (a) => voiture(a.car) },
    { titre: "Note", largeur: 45, valeur: (a) => `${a.note} / 5` },
    { titre: "Commentaire", largeur: 278, valeur: (a) => a.commentaire || "-" },
  ], avis, "Aucun avis publié.");

  if (!agence) {
    // Réclamations
    y = titreSection(doc, y, "Réclamations");
    y = tableau(doc, y, [
      { titre: "Date", largeur: 58, valeur: (r) => jourCourt(r.createdAt) },
      { titre: "Voiture", largeur: 90, valeur: (r) => voiture(r.booking?.car) },
      { titre: "Statut", largeur: 50, valeur: (r) => (r.statut === "resolue" ? "Résolue" : "Ouverte") },
      { titre: "Message", largeur: 150, valeur: (r) => r.message },
      { titre: "Réponse de RentCar", largeur: 147, valeur: (r) => r.reponse || "-" },
    ], reclamations, "Aucune réclamation.");

    sectionJournal(doc, y, journal);
  }

  await finHistorique(res, doc, client);
}

// Historique d'une agence (admin seulement) : ses voitures, les réservations reçues
// (quel client, quand, pour quelle voiture), les avis et réclamations, l'activité du compte.
// cars : ses voitures ; bookings peuplés (car + client) ; avis peuplés (car + client) ;
// reclamations peuplées (client + booking.car) ; journal : ActivityLog.
const ANNONCE = { approuvee: "En ligne", en_attente: "À valider", refusee: "Refusée" };

export async function envoyerHistoriqueAgence(res, { agence, cars, bookings, avis, reclamations, journal }) {
  const doc = debutHistorique(agence, "Historique agence", "Établi par l'administration RentCar");

  let y = identite(doc, 178, [
    ["Téléphone", agence.telephone],
    ["CIN du gérant", agence.cin],
    ["Registre de commerce", agence.registreCommerce],
    ["Compte", etatCompte(agence)],
    ["Adresse", agence.adresse],
    ["Agence depuis", jour(agence.createdAt)],
  ]);

  // Chiffres clés
  const confirmees = bookings.filter((b) => b.statut === "confirmee");
  const enLigne = cars.filter((c) => c.statut === "approuvee").length;
  y = tuiles(doc, y, [
    ["Voitures", `${cars.length} (${enLigne} en ligne)`],
    ["Réservations reçues", String(bookings.length)],
    ["Chiffre d'affaires", prix(confirmees.reduce((s, b) => s + b.prixTotal, 0))],
    ["Note moyenne", avis.length ? `${(avis.reduce((s, a) => s + a.note, 0) / avis.length).toFixed(1).replace(".", ",")} / 5` : "-"],
  ]);

  // Voitures, avec leur activité
  const parVoiture = (car) => bookings.filter((b) => String(b.car?._id) === String(car._id));
  y = titreSection(doc, y, "Voitures");
  y = tableau(doc, y, [
    { titre: "Voiture", largeur: 140, valeur: (c) => `${c.marque} ${c.modele} (${c.annee})` },
    { titre: "Ville", largeur: 80, valeur: (c) => c.ville },
    { titre: "Prix / jour", largeur: 65, valeur: (c) => prix(c.prixParJour), align: "right" },
    { titre: "Annonce", largeur: 65, valeur: (c) => ANNONCE[c.statut] },
    { titre: "Réservations", largeur: 65, valeur: (c) => String(parVoiture(c).length), align: "right" },
    { titre: "Chiffre d'aff.", largeur: 80, valeur: (c) => prix(parVoiture(c).filter((b) => b.statut === "confirmee").reduce((s, b) => s + b.prixTotal, 0)), align: "right" },
  ], cars, "Aucune voiture.");

  // Réservations reçues : qui a réservé, quand (date et heure de la demande), quoi.
  y = titreSection(doc, y, "Réservations reçues", "La plus récente en premier");
  y = tableau(doc, y, [
    { titre: "Demandée le", largeur: 78, valeur: (b) => dateHeure.format(b.createdAt) },
    { titre: "Client", largeur: 92, valeur: (b) => b.client?.nom || "Compte supprimé" },
    { titre: "Voiture", largeur: 95, valeur: (b) => voiture(b.car) },
    { titre: "Période", largeur: 110, valeur: (b) => `${jourCourt(b.dateDebut)} - ${jourCourt(b.dateFin)}` },
    { titre: "Total", largeur: 60, valeur: (b) => prix(b.prixTotal), align: "right" },
    { titre: "Statut", largeur: 60, valeur: statutLisible },
  ], bookings, "Aucune réservation reçue.");

  // Avis reçus
  y = titreSection(doc, y, "Avis reçus");
  y = tableau(doc, y, [
    { titre: "Date", largeur: 58, valeur: (a) => jourCourt(a.createdAt) },
    { titre: "Client", largeur: 90, valeur: (a) => a.client?.nom || "Compte supprimé" },
    { titre: "Voiture", largeur: 95, valeur: (a) => voiture(a.car) },
    { titre: "Note", largeur: 40, valeur: (a) => `${a.note} / 5` },
    { titre: "Commentaire", largeur: 212, valeur: (a) => a.commentaire || "-" },
  ], avis, "Aucun avis reçu.");

  // Réclamations des clients sur ses locations
  y = titreSection(doc, y, "Réclamations sur ses locations");
  y = tableau(doc, y, [
    { titre: "Date", largeur: 58, valeur: (r) => jourCourt(r.createdAt) },
    { titre: "Client", largeur: 80, valeur: (r) => r.client?.nom || "Compte supprimé" },
    { titre: "Voiture", largeur: 80, valeur: (r) => voiture(r.booking?.car) },
    { titre: "Statut", largeur: 47, valeur: (r) => (r.statut === "resolue" ? "Résolue" : "Ouverte") },
    { titre: "Message", largeur: 115, valeur: (r) => r.message },
    { titre: "Réponse de RentCar", largeur: 115, valeur: (r) => r.reponse || "-" },
  ], reclamations, "Aucune réclamation.");

  sectionJournal(doc, y, journal);
  await finHistorique(res, doc, agence);
}
