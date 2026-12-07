// Remplit la base avec des données de démonstration.
// ATTENTION : vide d'abord les collections users, cars, bookings, complaints et reviews.
// Usage : npm run seed
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../src/models/User.js";
import Car from "../src/models/Car.js";
import Booking from "../src/models/Booking.js";
import Complaint from "../src/models/Complaint.js";
import Review from "../src/models/Review.js";
import { today, daysBetween } from "../src/utils/validate.js";

if (process.env.NODE_ENV === "production") {
  console.error("Seed refusé en production.");
  process.exit(1);
}

const DAY = 24 * 60 * 60 * 1000;
const day = (offset) => new Date(today().getTime() + offset * DAY);

const USERS = [
  { key: "admin", nom: "Admin RentCar", email: "admin@rentcar.test", password: "Admin123!", role: "admin", telephone: "+216 00 000 100" },
  { key: "atlas", nom: "Atlas Location", email: "atlas@rentcar.test", password: "Agence123!", role: "agence", telephone: "+216 00 000 201" },
  { key: "sahel", nom: "Sahel Drive", email: "sahel@rentcar.test", password: "Agence123!", role: "agence", telephone: "+216 00 000 202" },
  { key: "yasmine", nom: "Yasmine Ben Ali", email: "yasmine@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 301" },
  { key: "karim", nom: "Karim Trabelsi", email: "karim@rentcar.test", password: "Client123!", role: "client", telephone: "+216 00 000 302" },
];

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
  // Pour la démo de modération admin :
  { key: "panamera", owner: "atlas", marque: "Porsche", modele: "Panamera 4 E-Hybrid", annee: 2024, prixParJour: 550, ville: "Tunis", carburant: "Hybride", boite: "Automatique", places: 4, img: "porsche-panamera", statut: "en_attente",
    description: "Berline de luxe hybride rechargeable, 470 ch. En attente de validation." },
  { key: "mustang", owner: "sahel", marque: "Ford", modele: "Mustang GT", annee: 2021, prixParJour: 450, ville: "Sousse", carburant: "Essence", boite: "Automatique", places: 4, img: "ford-mustang", statut: "refusee",
    description: "V8 5.0 L de 450 ch. Annonce refusée : photos et assurance à compléter." },
];

// [client, voiture, début, fin (en jours depuis aujourd'hui), statut]
const BOOKINGS = [
  ["yasmine", "polo", 5, 8, "confirmee"],
  ["yasmine", "a7", 20, 23, "en_attente"],
  ["yasmine", "juke", 3, 5, "annulee"],
  ["yasmine", "gla", -60, -56, "confirmee"],
  ["yasmine", "explorer", -120, -113, "confirmee"],
  ["karim", "tesla", 2, 6, "en_attente"],
  ["karim", "p911", 10, 12, "refusee"],
  ["karim", "golf", -30, -25, "confirmee"],
  ["karim", "camry", -95, -90, "confirmee"],
  ["karim", "bmw4", -10, -7, "confirmee"],
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connecté :", mongoose.connection.name);

  await Promise.all([
    User.deleteMany({}),
    Car.deleteMany({}),
    Booking.deleteMany({}),
    Complaint.deleteMany({}),
    Review.deleteMany({}),
  ]);

  const users = {};
  for (const { key, password, ...data } of USERS) {
    users[key] = await User.create({ ...data, password: await bcrypt.hash(password, 10) });
  }

  const cars = {};
  for (const { key, owner, img, statut = "approuvee", ...data } of CARS) {
    cars[key] = await Car.create({ ...data, statut, images: [`/cars/${img}.webp`], owner: users[owner]._id });
  }

  const bookings = [];
  for (const [client, car, debut, fin, statut] of BOOKINGS) {
    const dateDebut = day(debut);
    const dateFin = day(fin);
    bookings.push(
      await Booking.create({
        client: users[client]._id,
        car: cars[car]._id,
        dateDebut,
        dateFin,
        prixTotal: daysBetween(dateDebut, dateFin) * cars[car].prixParJour,
        statut,
      })
    );
  }

  await Complaint.create([
    {
      booking: bookings[3]._id,
      client: users.yasmine._id,
      message: "Le véhicule a été livré avec 40 minutes de retard à l'aéroport d'Enfidha.",
    },
    {
      booking: bookings[7]._id,
      client: users.karim._id,
      message: "La climatisation est tombée en panne pendant deux jours de la location.",
      statut: "resolue",
      reponse: "Un geste commercial de 50 DT vous a été accordé. Merci pour votre patience.",
    },
  ]);

  // Avis sur des locations terminées. Explorer (Yasmine) et BMW Série 4 (Karim) restent
  // sans avis pour montrer le bouton « Donner mon avis ».
  const REVIEWS = [
    [3, 4, "Voiture propre et très confortable. Seul bémol : le retard à la livraison."],
    [7, 3, "Golf agréable sur la route, mais la climatisation a lâché deux jours."],
    [8, 5, "Silencieuse et vraiment sobre : moins de 5 L/100 km entre Tunis et Bizerte."],
  ];
  await Review.create(
    REVIEWS.map(([i, note, commentaire]) => ({
      booking: bookings[i]._id,
      client: bookings[i].client,
      car: bookings[i].car,
      note,
      commentaire,
    }))
  );

  console.log(
    `Seed terminé : ${USERS.length} utilisateurs, ${CARS.length} voitures ` +
      `(${CARS.filter((c) => !c.statut).length} approuvées), ${BOOKINGS.length} réservations, ` +
      `2 réclamations, ${REVIEWS.length} avis.`
  );
  console.table(USERS.map(({ email, password, role }) => ({ role, email, password })));
}

seed()
  .catch((err) => {
    console.error("Erreur pendant le seed :", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
