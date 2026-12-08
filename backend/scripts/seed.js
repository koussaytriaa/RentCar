// Remplit la base avec des données de démonstration pour que tous les tableaux de bord
// aient de quoi afficher : 4 rôles de comptes, 17 voitures, ~200 réservations sur 12 mois,
// des avis, des réclamations, des favoris, des notifications et un journal d'activité.
//
// ATTENTION : vide d'abord les collections. Par sécurité, le script REFUSE de tourner si
// la base contient des comptes qui ne viennent pas du seed (e-mail hors @rentcar.test),
// sauf avec l'option --force :   npm run seed -- --force
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import User from "../src/models/User.js";
import Car from "../src/models/Car.js";
import Booking, { numeroDeRecu } from "../src/models/Booking.js";
import Complaint from "../src/models/Complaint.js";
import Review from "../src/models/Review.js";
import Favorite from "../src/models/Favorite.js";
import Notification from "../src/models/Notification.js";
import ActivityLog from "../src/models/ActivityLog.js";
import { today, daysBetween } from "../src/utils/validate.js";
import { UPLOADS_DIR } from "../src/utils/uploads.js";
import { identiconPng } from "./avatar.js";

if (process.env.NODE_ENV === "production") {
  console.error("Seed refusé en production.");
  process.exit(1);
}

const DAY = 24 * 60 * 60 * 1000;
const day = (offset) => new Date(today().getTime() + offset * DAY);
const heures = (date, h) => new Date(date.getTime() + h * 60 * 60 * 1000);

// Générateur pseudo-aléatoire à graine fixe : le même jeu de données à chaque lancement.
let graine = 20261208;
function hasard() {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min, max) => min + Math.floor(hasard() * (max - min + 1));
const choisir = (liste) => liste[Math.floor(hasard() * liste.length)];

// complet : photo + CIN (+ registre pour une agence). verifie : badge posé par l'admin.
const USERS = [
  { key: "admin", nom: "Admin RentCar", email: "admin@rentcar.test", password: "Admin123!", role: "admin", telephone: "+216 00 000 100", cin: "00000100", complet: true, verifie: true },
  { key: "atlas", nom: "Atlas Location", email: "atlas@rentcar.test", password: "Agence123!", role: "agence", telephone: "+216 00 000 201", adresse: "Avenue Habib Bourguiba, Tunis", cin: "00000201", registreCommerce: "1234567A", complet: true, verifie: true },
  { key: "sahel", nom: "Sahel Drive", email: "sahel@rentcar.test", password: "Agence123!", role: "agence", telephone: "+216 00 000 202", adresse: "Boulevard du 14 Janvier, Sousse", cin: "00000202", registreCommerce: "7654321B", complet: true, verifie: true },
  { key: "capbon", nom: "Cap Bon Cars", email: "capbon@rentcar.test", password: "Agence123!", role: "agence", telephone: "+216 00 000 203", adresse: "Rue de la Plage, Nabeul", cin: "00000203", registreCommerce: "1112223C", complet: true, verifie: false },
  { key: "yasmine", nom: "Yasmine Ben Ali", email: "yasmine@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 301", adresse: "Les Berges du Lac, Tunis", cin: "00000301", complet: true, verifie: true },
  { key: "karim", nom: "Karim Trabelsi", email: "karim@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 302", adresse: "Route de la Corniche, Sousse", cin: "00000302", complet: true, verifie: true },
  { key: "ines", nom: "Inès Chaabane", email: "ines@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 303", cin: "00000303", complet: true, verifie: true },
  { key: "mehdi", nom: "Mehdi Jlassi", email: "mehdi@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 304", cin: "00000304", complet: true, verifie: false },
  { key: "salma", nom: "Salma Haddad", email: "salma@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 305", cin: "00000305", complet: true, verifie: true },
  { key: "amine", nom: "Amine Bouazizi", email: "amine@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 306", cin: "00000306", complet: true, verifie: false },
  { key: "nour", nom: "Nour Mansour", email: "nour@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 307", cin: "00000307", complet: true, verifie: true },
  // Profil incomplet (ni photo ni CIN) : montre le blocage de la réservation.
  { key: "sami", nom: "Sami Gharbi", email: "sami@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 308", complet: false },
  // Compte suspendu : montre la suspension côté admin.
  { key: "walid", nom: "Walid Ferchichi", email: "walid@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 309", cin: "00000309", complet: true, suspendu: true },
];
const CLIENTS_ACTIFS = ["yasmine", "karim", "ines", "mehdi", "salma", "amine", "nour"];

// images : chemins résolus par le frontend vers src/assets/cars/*.webp
const CARS = [
  { key: "polo", owner: "atlas", marque: "Volkswagen", modele: "Polo", annee: 2023, prixParJour: 85, ville: "Tunis", carburant: "Essence", boite: "Manuelle", places: 5, img: "vw-polo",
    description: "Citadine agile et économique, idéale pour circuler dans Tunis. Climatisation, Bluetooth et caméra de recul." },
  { key: "accent", owner: "atlas", marque: "Hyundai", modele: "Accent", annee: 2022, prixParJour: 95, ville: "Sfax", carburant: "Essence", boite: "Automatique", places: 5, img: "hyundai-accent",
    description: "Berline confortable avec un grand coffre. Boîte automatique, régulateur de vitesse et écran tactile." },
  { key: "camry", owner: "atlas", marque: "Toyota", modele: "Camry Hybrid", annee: 2024, prixParJour: 160, ville: "Tunis", carburant: "Hybride", boite: "Automatique", places: 5, img: "toyota-camry",
    description: "Grande berline hybride, silencieuse en ville et sobre sur autoroute (environ 4,5 L/100 km)." },
  { key: "tesla", owner: "atlas", marque: "Tesla", modele: "Model 3", annee: 2024, prixParJour: 220, ville: "Tunis", carburant: "Électrique", boite: "Automatique", places: 5, img: "tesla-model-3",
    description: "100 % électrique, 500 km d'autonomie. Livrée chargée, câble de recharge Type 2 inclus." },
  { key: "bmw4", owner: "atlas", marque: "BMW", modele: "Série 4 Coupé", annee: 2023, prixParJour: 260, ville: "Tunis", carburant: "Diesel", boite: "Automatique", places: 4, img: "bmw-serie-4",
    description: "Coupé sportif au toucher de route précis. Sièges chauffants, affichage tête haute et pack M." },
  { key: "p911", owner: "atlas", marque: "Porsche", modele: "911 Carrera", annee: 2022, prixParJour: 650, ville: "Tunis", carburant: "Essence", boite: "Automatique", places: 4, img: "porsche-911",
    description: "L'icône. 385 ch, boîte PDK, échappement sport. Permis de plus de 5 ans exigé." },
  { key: "fiat", owner: "sahel", marque: "Fiat", modele: "500", annee: 2022, prixParJour: 75, ville: "Hammamet", carburant: "Essence", boite: "Manuelle", places: 4, img: "fiat-500",
    description: "Petite, stylée et facile à garer dans les ruelles de Hammamet. Toit panoramique." },
  { key: "golf", owner: "sahel", marque: "Volkswagen", modele: "Golf 8", annee: 2023, prixParJour: 110, ville: "Sousse", carburant: "Diesel", boite: "Manuelle", places: 5, img: "vw-golf",
    description: "Compacte polyvalente et sobre, parfaite pour les longs trajets sur la côte du Sahel." },
  { key: "juke", owner: "sahel", marque: "Nissan", modele: "Juke", annee: 2023, prixParJour: 130, ville: "Monastir", carburant: "Essence", boite: "Automatique", places: 5, img: "nissan-juke",
    description: "Crossover compact au look affirmé. Position de conduite haute et aides à la conduite." },
  { key: "gla", owner: "sahel", marque: "Mercedes-Benz", modele: "GLA", annee: 2024, prixParJour: 240, ville: "Sousse", carburant: "Diesel", boite: "Automatique", places: 5, img: "mercedes-gla",
    description: "SUV premium compact. Intérieur cuir, MBUX, livraison possible à l'aéroport Enfidha." },
  { key: "explorer", owner: "sahel", marque: "Ford", modele: "Explorer", annee: 2022, prixParJour: 280, ville: "Djerba", carburant: "Essence", boite: "Automatique", places: 7, img: "ford-explorer",
    description: "Grand SUV 7 places pour les familles et les excursions vers le sud. Transmission intégrale." },
  { key: "a7", owner: "sahel", marque: "Audi", modele: "A7 Sportback", annee: 2024, prixParJour: 380, ville: "Hammamet", carburant: "Hybride", boite: "Automatique", places: 5, img: "audi-a7",
    description: "Grand coupé 4 portes hybride rechargeable. Confort de limousine, quattro et Matrix LED." },
  { key: "clio", owner: "capbon", marque: "Renault", modele: "Clio 5", annee: 2023, prixParJour: 80, ville: "Nabeul", carburant: "Diesel", boite: "Manuelle", places: 5, img: "vw-polo",
    description: "Citadine sobre et fiable pour découvrir le Cap Bon, de Nabeul à Kélibia." },
  { key: "i20", owner: "capbon", marque: "Hyundai", modele: "i20", annee: 2022, prixParJour: 70, ville: "Nabeul", carburant: "Essence", boite: "Manuelle", places: 5, img: "hyundai-accent",
    description: "Petite voiture économique, parfaite pour les plages de Hammamet Nord." },
  { key: "tipo", owner: "capbon", marque: "Fiat", modele: "Tipo", annee: 2023, prixParJour: 90, ville: "Kélibia", carburant: "Diesel", boite: "Manuelle", places: 5, img: "fiat-500",
    description: "Berline compacte au grand coffre, idéale pour les vacances en famille." },
  // Pour la démo de modération admin :
  { key: "panamera", owner: "atlas", marque: "Porsche", modele: "Panamera 4 E-Hybrid", annee: 2024, prixParJour: 550, ville: "Tunis", carburant: "Hybride", boite: "Automatique", places: 4, img: "porsche-panamera", statut: "en_attente",
    description: "Berline de luxe hybride rechargeable, 470 ch. En attente de validation." },
  { key: "mustang", owner: "sahel", marque: "Ford", modele: "Mustang GT", annee: 2021, prixParJour: 450, ville: "Sousse", carburant: "Essence", boite: "Automatique", places: 4, img: "ford-mustang", statut: "refusee",
    description: "V8 5.0 L de 450 ch. Annonce refusée : photos et assurance à compléter." },
];

const COMMENTAIRES = [
  [5, "Voiture impeccable, agence très réactive. Je recommande sans hésiter."],
  [5, "Livraison à l'heure, véhicule propre et plein fait. Parfait."],
  [4, "Très bonne expérience, juste un peu d'attente à la remise des clés."],
  [4, "Confortable et économique sur autoroute. Bon rapport qualité-prix."],
  [3, "Correcte, mais l'intérieur aurait mérité un meilleur nettoyage."],
  [5, ""],
  [4, ""],
  [2, "Retard de 45 minutes au rendez-vous et peu de carburant au départ."],
  [5, "Agence arrangeante, ils ont accepté un retour tardif sans frais."],
  [3, "Rien à signaler, voiture conforme à l'annonce."],
];

const RECLAMATIONS = [
  ["Le véhicule a été livré avec 40 minutes de retard à l'aéroport d'Enfidha.", ""],
  ["La climatisation est tombée en panne pendant deux jours de la location.", "Un geste commercial de 50 DT vous a été accordé. Merci pour votre patience."],
  ["On m'a facturé un plein alors que j'ai rendu la voiture avec le réservoir plein.", "Après vérification avec l'agence, les frais de carburant vous sont remboursés."],
  ["Le pneu avant gauche était presque à plat au moment du départ.", ""],
  ["L'agence ne répondait pas au téléphone le jour du retour.", "L'agence a été rappelée à l'ordre. Désolés pour ce désagrément."],
];

// Enregistre l'avatar généré dans uploads/avatars et renvoie son URL (comme un vrai envoi).
async function avatar(email) {
  const dossier = path.join(UPLOADS_DIR, "avatars");
  await fs.mkdir(dossier, { recursive: true });
  const nom = `${crypto.randomBytes(16).toString("hex")}.png`;
  await fs.writeFile(path.join(dossier, nom), identiconPng(email));
  return `/uploads/avatars/${nom}`;
}

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connecté :", mongoose.connection.name);

  // Garde-fou : ne jamais effacer des comptes créés à la main sans le demander.
  const autres = await User.countDocuments({ email: { $not: /@rentcar\.test$/ } });
  if (autres > 0 && !process.argv.includes("--force")) {
    console.error(
      `\nSeed annulé : la base « ${mongoose.connection.name} » contient ${autres} compte(s) qui ne viennent pas du seed.\n` +
        "Le seed efface TOUT. Pour confirmer : npm run seed -- --force\n"
    );
    process.exitCode = 1;
    return;
  }

  await Promise.all(
    [User, Car, Booking, Complaint, Review, Favorite, Notification, ActivityLog].map((M) => M.deleteMany({}))
  );
  await Promise.all([User, Car, Booking, Review, Favorite, Notification, ActivityLog].map((M) => M.syncIndexes()));

  // ---------- Comptes ----------
  const users = {};
  for (const { key, password, complet, verifie = false, cin, registreCommerce = "", ...data } of USERS) {
    const photo = complet ? await avatar(data.email) : "";
    users[key] = await User.create({
      ...data,
      password: await bcrypt.hash(password, 10),
      photo,
      ...(cin && { cin }),
      registreCommerce,
      profileComplete: Boolean(complet),
      verified: verifie,
    });
    // Comptes créés il y a 10 à 13 mois (pour la courbe des inscriptions, quelques-uns plus récents).
    const anciennete = key === "sami" ? 3 : key === "capbon" ? 40 : entre(60, 380);
    // createdAt est protégé par Mongoose (immuable) : on passe par le pilote MongoDB direct.
    await User.collection.updateOne({ _id: users[key]._id }, { $set: { createdAt: day(-anciennete) } });
  }

  // ---------- Voitures ----------
  const cars = {};
  for (const { key, owner, img, statut = "approuvee", ...data } of CARS) {
    cars[key] = await Car.create({ ...data, statut, images: [`/cars/${img}.webp`], owner: users[owner]._id });
  }
  const approuvees = Object.values(cars).filter((c) => c.statut === "approuvee");

  // ---------- Réservations ----------
  // Pour chaque voiture, une suite de locations qui ne se chevauchent jamais,
  // d'il y a 11 mois à dans 6 semaines.
  const docs = [];
  for (const car of approuvees) {
    let debut = -entre(320, 340);
    while (debut < 42) {
      const jours = entre(2, 7);
      const fin = debut + jours;
      let statut;
      if (fin <= 0) statut = hasard() < 0.78 ? "confirmee" : choisir(["annulee", "refusee"]); // passée
      else if (debut <= 0) statut = "confirmee"; // en cours aujourd'hui
      else statut = hasard() < 0.5 ? "confirmee" : hasard() < 0.75 ? "en_attente" : "annulee"; // à venir

      // Demande faite 3 à 20 jours avant le départ, jamais dans le futur ; réponse 2 à 30 h après.
      const createdAt = heures(day(Math.min(debut - entre(3, 20), -entre(1, 12))), entre(8, 21));
      const decision = new Date(Math.min(heures(createdAt, entre(2, 30)).getTime(), Date.now() - 60 * 60 * 1000));
      const historique = [{ statut: "en_attente", date: createdAt, par: "client" }];
      if (statut !== "en_attente")
        historique.push({ statut, date: decision, par: statut === "annulee" ? "client" : "agence" });

      const doc = new Booking({
        car: car._id,
        client: users[choisir(CLIENTS_ACTIFS)]._id,
        dateDebut: day(debut),
        dateFin: day(fin),
        prixTotal: jours * car.prixParJour,
        statut,
        historique,
      });
      doc.createdAt = createdAt;
      doc.updatedAt = statut === "en_attente" ? createdAt : decision;
      if (statut === "confirmee") doc.numeroRecu = numeroDeRecu(doc, decision);
      docs.push(doc);
      debut = fin + entre(6, 26);
    }
  }
  // timestamps: false → on garde les dates de création choisies ci-dessus.
  const bookings = await Booking.insertMany(docs, { timestamps: false });

  // Yasmine : une location à venir confirmée et une demande en attente garanties.
  const yasmine = users.yasmine._id;
  for (const b of bookings.filter((x) => x.dateDebut > today() && x.statut !== "annulee").slice(0, 2)) {
    await Booking.updateOne({ _id: b._id }, { $set: { client: yasmine } }, { timestamps: false });
    b.client = yasmine;
  }

  // ---------- Avis (60 % des locations terminées) ----------
  const terminees = bookings.filter((b) => b.statut === "confirmee" && b.dateFin <= today());
  const avisDocs = terminees
    .filter(() => hasard() < 0.6)
    .map((b) => {
      const [note, commentaire] = choisir(COMMENTAIRES);
      const r = new Review({ booking: b._id, client: b.client, car: b.car, note, commentaire });
      r.createdAt = r.updatedAt = heures(b.dateFin, entre(4, 72));
      return r;
    });
  await Review.insertMany(avisDocs, { timestamps: false });

  // ---------- Réclamations ----------
  const reclamations = RECLAMATIONS.map(([message, reponse], i) => {
    const b = terminees[terminees.length - 1 - i * 3];
    const c = new Complaint({ booking: b._id, client: b.client, message, reponse, statut: reponse ? "resolue" : "ouverte" });
    c.createdAt = heures(b.dateFin, 20);
    c.updatedAt = reponse ? heures(b.dateFin, 70) : c.createdAt;
    return c;
  });
  await Complaint.insertMany(reclamations, { timestamps: false });

  // ---------- Favoris ----------
  const favoris = [];
  for (const key of CLIENTS_ACTIFS) {
    const choix = new Set(Array.from({ length: entre(2, 4) }, () => choisir(approuvees)._id.toString()));
    for (const car of choix) favoris.push({ client: users[key]._id, car });
  }
  await Favorite.insertMany(favoris);

  // ---------- Notifications et journal d'activité ----------
  const noms = Object.fromEntries(Object.values(users).map((u) => [String(u._id), u]));
  const carsParId = Object.fromEntries(Object.values(cars).map((c) => [String(c._id), c]));
  const notifs = [];
  const logs = [];
  const log = (acteur, action, description, cible, date) =>
    logs.push({ acteur: acteur._id, nomActeur: acteur.nom, role: acteur.role, action, description, cible, createdAt: date });

  for (const b of bookings) {
    const car = carsParId[String(b.car)];
    const client = noms[String(b.client)];
    const agence = noms[String(car.owner)];
    const voiture = `${car.marque} ${car.modele}`;
    const cible = { type: "booking", id: b._id };
    log(client, "reservation.creee", `a demandé ${voiture} (${daysBetween(b.dateDebut, b.dateFin)} j)`, cible, b.historique[0].date);
    const decision = b.historique[1];
    if (decision) {
      const auteur = decision.par === "client" ? client : agence;
      const verbe = { confirmee: "a confirmé", refusee: "a refusé", annulee: "a annulé" }[decision.statut];
      log(auteur, `reservation.${decision.statut}`, `${verbe} une réservation de ${voiture}`, cible, decision.date);
    }
    // Notifications des 3 dernières semaines seulement (les plus anciennes lues).
    const recente = b.historique.at(-1).date > day(-21);
    if (recente && decision?.statut === "confirmee")
      notifs.push({ user: client._id, type: "reservation", titre: "Réservation confirmée", message: `${voiture} est à vous. Votre reçu PDF est disponible.`, lien: `/client/reservations/${b._id}`, lu: decision.date < day(-5), createdAt: decision.date });
    if (recente && decision?.statut === "refusee")
      notifs.push({ user: client._id, type: "reservation", titre: "Réservation refusée", message: `L'agence n'a pas pu accepter votre demande pour ${voiture}.`, lien: `/client/reservations/${b._id}`, lu: decision.date < day(-5), createdAt: decision.date });
    if (b.statut === "en_attente")
      notifs.push({ user: agence._id, type: "reservation", titre: "Nouvelle demande de réservation", message: `${client.nom} souhaite louer ${voiture}.`, lien: "/agence/reservations?statut=en_attente", lu: false, createdAt: b.createdAt });
  }
  for (const r of avisDocs) {
    const car = carsParId[String(r.car)];
    log(noms[String(r.client)], "avis.cree", `a noté ${car.marque} ${car.modele} ${r.note}/5`, { type: "review", id: r._id }, r.createdAt);
    if (r.createdAt > day(-21))
      notifs.push({ user: car.owner, type: "avis", titre: `Nouvel avis : ${r.note}/5`, message: `${car.marque} ${car.modele}`, lien: "/agence/avis", lu: r.createdAt < day(-7), createdAt: r.createdAt });
  }
  for (const c of reclamations) {
    log(noms[String(c.client)], "reclamation.creee", "a ouvert une réclamation", { type: "complaint", id: c._id }, c.createdAt);
    if (c.statut === "resolue") {
      log(users.admin, "reclamation.repondue", `a résolu la réclamation de ${noms[String(c.client)].nom}`, { type: "complaint", id: c._id }, c.updatedAt);
      notifs.push({ user: c.client, type: "reclamation", titre: "Réclamation résolue", message: c.reponse, lien: "/client/reclamations", lu: true, createdAt: c.updatedAt });
    } else {
      notifs.push({ user: users.admin._id, type: "reclamation", titre: "Nouvelle réclamation", message: c.message, lien: "/admin/reclamations?statut=ouverte", lu: false, createdAt: c.createdAt });
    }
  }
  for (const car of Object.values(cars)) {
    log(noms[String(car.owner)], "voiture.creee", `a publié ${car.marque} ${car.modele}`, { type: "car", id: car._id }, day(-entre(330, 360)));
    if (car.statut !== "en_attente")
      log(users.admin, `voiture.${car.statut}`, `a passé ${car.marque} ${car.modele} au statut « ${car.statut} »`, { type: "car", id: car._id }, day(-entre(300, 329)));
    else
      notifs.push({ user: users.admin._id, type: "voiture", titre: "Voiture à valider", message: `${car.marque} ${car.modele} (${car.ville}) attend votre validation.`, lien: "/admin/voitures?statut=en_attente", lu: false, createdAt: day(-1) });
  }
  log(users.admin, "compte.suspendu", `a suspendu le compte de ${users.walid.nom}`, { type: "user", id: users.walid._id }, day(-12));
  notifs.push({ user: users.sami._id, type: "compte", titre: "Bienvenue sur RentCar", message: "Complétez votre profil (photo et numéro de CIN) pour pouvoir réserver une voiture.", lien: "/profil", lu: false, createdAt: day(-3) });
  notifs.push({ user: users.yasmine._id, type: "compte", titre: "Profil vérifié", message: "L'équipe RentCar a vérifié votre identité.", lien: "/profil", lu: true, createdAt: day(-90) });

  await Notification.insertMany(notifs.map((n) => ({ ...n, updatedAt: n.createdAt })), { timestamps: false });
  await ActivityLog.insertMany(logs, { timestamps: false });

  const parStatut = bookings.reduce((acc, b) => ({ ...acc, [b.statut]: (acc[b.statut] || 0) + 1 }), {});
  console.log(
    `Seed terminé : ${USERS.length} comptes, ${CARS.length} voitures, ${bookings.length} réservations ` +
      `(${Object.entries(parStatut).map(([k, v]) => `${v} ${k}`).join(", ")}), ${avisDocs.length} avis, ` +
      `${reclamations.length} réclamations, ${favoris.length} favoris, ${notifs.length} notifications, ${logs.length} lignes de journal.`
  );
  console.table(
    USERS.filter((u) => ["admin", "atlas", "sahel", "yasmine", "karim", "sami"].includes(u.key)).map(({ email, password, role }) => ({ role, email, password }))
  );
}

seed()
  .catch((err) => {
    console.error("Erreur pendant le seed :", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
