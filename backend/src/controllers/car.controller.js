import mongoose from "mongoose";
import Car, { CARBURANTS, BOITES, CAR_STATUTS } from "../models/Car.js";
import Booking, { ACTIVE_STATUTS } from "../models/Booking.js";
import Review from "../models/Review.js";
import {
  isValidId,
  isNonEmptyString,
  escapeRegex,
  parseDay,
  today,
  isImageUrl,
} from "../utils/validate.js";
import { filtreCatalogue } from "../utils/catalogue.js";
import { nettoyerPhotos } from "../utils/uploads.js";
import { lirePagination, lireRecherche, paginer } from "../utils/paginate.js";
import { notifierAdmins } from "../utils/notify.js";
import { journaliser } from "../utils/activity.js";

const MAX_IMAGES = 6;
const SANS_AVIS = { moyenne: 0, nombre: 0 };

function validateCarInput(body) {
  const { marque, modele, annee, prixParJour, ville, carburant, boite, places, images, description } = body;
  const anneeMax = new Date().getFullYear() + 1;

  if (!isNonEmptyString(marque, 40)) return "La marque est obligatoire (40 caractères max).";
  if (!isNonEmptyString(modele, 60)) return "Le modèle est obligatoire (60 caractères max).";
  if (!Number.isInteger(Number(annee)) || annee === "" || Number(annee) < 1990 || Number(annee) > anneeMax)
    return `L'année doit être comprise entre 1990 et ${anneeMax}.`;
  if (prixParJour === "" || !Number.isFinite(Number(prixParJour)) || Number(prixParJour) < 1 || Number(prixParJour) > 10000)
    return "Le prix par jour doit être compris entre 1 et 10 000 DT.";
  if (!isNonEmptyString(ville, 60)) return "La ville est obligatoire.";
  if (!CARBURANTS.includes(carburant)) return "Carburant invalide.";
  if (!BOITES.includes(boite)) return "Type de boîte invalide.";
  if (!Number.isInteger(Number(places)) || places === "" || Number(places) < 1 || Number(places) > 9)
    return "Le nombre de places doit être compris entre 1 et 9.";
  if (images !== undefined) {
    if (!Array.isArray(images) || images.length > MAX_IMAGES)
      return `${MAX_IMAGES} images maximum.`;
    if (!images.every(isImageUrl))
      return "Photo invalide : ajoutez-la avec le bouton « Ajouter des photos » (JPEG, PNG ou WebP).";
  }
  if (description !== undefined && (typeof description !== "string" || description.length > 1500))
    return "La description ne doit pas dépasser 1500 caractères.";
  return null;
}

// Liste blanche des champs modifiables par l'agence (jamais statut ni owner).
// "tunis", "TUNIS " et "Tunis" : une seule ville (liste des villes, filtres).
const normaliserVille = (v) =>
  v
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("fr")
    .replace(/(^|[\s'-])(\p{L})/gu, (m, sep, lettre) => sep + lettre.toLocaleUpperCase("fr"));

const pickCarFields = (body) => ({
  marque: body.marque.trim(),
  modele: body.modele.trim(),
  annee: Number(body.annee),
  prixParJour: Number(body.prixParJour),
  ville: normaliserVille(body.ville),
  carburant: body.carburant,
  boite: body.boite,
  places: Number(body.places),
  images: (body.images || []).map((url) => url.trim()),
  description: (body.description || "").trim(),
});

// ---------- Public ----------

// Tris du catalogue : ?tri=recent|prix_asc|prix_desc|note
const TRIS_CATALOGUE = {
  recent: { createdAt: -1 },
  prix_asc: { prixParJour: 1 },
  prix_desc: { prixParJour: -1 },
  note: { createdAt: -1 }, // trié après calcul des notes (voir plus bas)
};

// GET /api/cars?ville&prixMin&prixMax&carburant&boite&places&dateDebut&dateFin&tri
export const getCars = async (req, res) => {
  try {
    const { ville, prixMin, prixMax, carburant, boite, places, dateDebut, dateFin } = req.query;
    const tri = TRIS_CATALOGUE[req.query.tri] ? req.query.tri : "recent";
    const filter = await filtreCatalogue();

    if (typeof ville === "string" && ville.trim())
      filter.ville = new RegExp(escapeRegex(ville.trim()), "i");

    if (prixMax !== undefined && prixMax !== "") {
      const max = Number(prixMax);
      if (!Number.isFinite(max) || max <= 0)
        return res.status(400).json({ message: "Le prix maximum est invalide." });
      filter.prixParJour = { ...filter.prixParJour, $lte: max };
    }

    if (prixMin !== undefined && prixMin !== "") {
      const min = Number(prixMin);
      if (!Number.isFinite(min) || min < 0)
        return res.status(400).json({ message: "Le prix minimum est invalide." });
      filter.prixParJour = { ...filter.prixParJour, $gte: min };
    }

    if (places !== undefined && places !== "") {
      const n = Number(places);
      if (!Number.isInteger(n) || n < 1 || n > 9)
        return res.status(400).json({ message: "Nombre de places invalide." });
      filter.places = { $gte: n };
    }

    if (carburant !== undefined && carburant !== "") {
      if (!CARBURANTS.includes(carburant)) return res.status(400).json({ message: "Carburant invalide." });
      filter.carburant = carburant;
    }

    if (boite !== undefined && boite !== "") {
      if (!BOITES.includes(boite)) return res.status(400).json({ message: "Type de boîte invalide." });
      filter.boite = boite;
    }

    // Avec des dates : on retire les voitures déjà réservées (en attente ou confirmées)
    // sur une période qui chevauche [dateDebut, dateFin[.
    if (dateDebut || dateFin) {
      const debut = parseDay(dateDebut);
      const fin = parseDay(dateFin);
      if (!debut || !fin)
        return res.status(400).json({ message: "Les dates doivent être au format AAAA-MM-JJ." });
      if (fin <= debut)
        return res.status(400).json({ message: "La date de retour doit être après la date de départ." });

      const busyCarIds = await Booking.distinct("car", {
        statut: { $in: ACTIVE_STATUTS },
        dateDebut: { $lt: fin },
        dateFin: { $gt: debut },
      });
      filter._id = { $nin: busyCarIds };
    }

    const cars = await Car.find(filter).sort(TRIS_CATALOGUE[tri]).populate("owner", "nom verified");
    // Note moyenne et nombre d'avis, en une seule requête pour toute la liste.
    const avis = await Review.statsParVoiture(cars.map((c) => c._id));
    const liste = cars.map((c) => ({ ...c.toJSON(), avis: avis.get(String(c._id)) || SANS_AVIS }));
    if (tri === "note") liste.sort((a, b) => b.avis.moyenne - a.avis.moyenne || b.avis.nombre - a.avis.nombre);
    res.json({ cars: liste });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/cars/options : listes de choix partagées avec le frontend (évite de les dupliquer)
// + chiffres du catalogue publié (nombre de voitures, prix min et max).
export const getCarOptions = async (req, res) => {
  try {
    const catalogue = await filtreCatalogue();
    const [villes, [chiffres]] = await Promise.all([
      Car.distinct("ville", catalogue),
      Car.aggregate([
        { $match: catalogue },
        { $group: { _id: null, total: { $sum: 1 }, prixMin: { $min: "$prixParJour" }, prixMax: { $max: "$prixParJour" } } },
      ]),
    ]);
    res.json({
      options: {
        carburants: CARBURANTS,
        boites: BOITES,
        villes: villes.sort((a, b) => a.localeCompare(b, "fr")),
        total: chiffres?.total || 0,
        prixMin: chiffres?.prixMin || 0,
        prixMax: chiffres?.prixMax || 0,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/cars/:id : voiture du catalogue + périodes déjà réservées (dates seulement).
export const getCar = async (req, res) => {
  try {
    if (!isValidId(req.params.id))
      return res.status(400).json({ message: "Identifiant invalide." });

    const car = await Car.findOne({ _id: req.params.id, ...(await filtreCatalogue()) }).populate(
      "owner",
      "nom telephone photo verified"
    );
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });

    const [reservations, avis] = await Promise.all([
      Booking.find(
        { car: car._id, statut: { $in: ACTIVE_STATUTS }, dateFin: { $gt: today() } },
        { dateDebut: 1, dateFin: 1, _id: 0 }
      ).sort({ dateDebut: 1 }),
      Review.statsParVoiture([car._id]),
    ]);

    res.json({ car: { ...car.toJSON(), avis: avis.get(String(car._id)) || SANS_AVIS }, reservations });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Agence (toujours filtré par owner) ----------

// GET /api/cars/mine?q&statut&page&limit&sort
// Tableau « Mes voitures » : chaque voiture avec son nombre de locations, son revenu et sa note.
export const getMyCars = async (req, res) => {
  try {
    const filtre = { owner: req.user.id };
    const { statut } = req.query;
    if (statut !== undefined && statut !== "") {
      if (!CAR_STATUTS.includes(statut)) return res.status(400).json({ message: "Statut invalide." });
      filtre.statut = statut;
    }
    const q = lireRecherche(req.query);
    if (q) filtre.$or = [{ marque: q }, { modele: q }, { ville: q }];

    const pagination = lirePagination(req.query, {
      triables: ["createdAt", "prixParJour", "marque", "annee", "statut"],
      limite: 10,
    });
    const [{ items, total, page, pages }, parStatut] = await Promise.all([
      paginer(Car, filtre, pagination),
      // Compteurs des pastilles de filtre (toutes les voitures de l'agence).
      Car.aggregate([{ $match: { owner: new mongoose.Types.ObjectId(req.user.id) } }, { $group: { _id: "$statut", n: { $sum: 1 } } }]),
    ]);
    const compteurs = Object.fromEntries(parStatut.map((s) => [s._id, s.n]));
    compteurs.tous = parStatut.reduce((t, s) => t + s.n, 0);

    const ids = items.map((c) => c._id);
    const [avis, locations] = await Promise.all([
      Review.statsParVoiture(ids),
      Booking.aggregate([
        { $match: { car: { $in: ids }, statut: "confirmee" } },
        { $group: { _id: "$car", nombre: { $sum: 1 }, revenu: { $sum: "$prixTotal" } } },
      ]),
    ]);
    const parVoiture = new Map(locations.map((l) => [String(l._id), l]));
    const cars = items.map((c) => ({
      ...c.toJSON(),
      avis: avis.get(String(c._id)) || SANS_AVIS,
      locations: parVoiture.get(String(c._id))?.nombre || 0,
      revenu: parVoiture.get(String(c._id))?.revenu || 0,
    }));
    res.json({ cars, total, page, pages, compteurs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

export const createCar = async (req, res) => {
  try {
    const error = validateCarInput(req.body);
    if (error) return res.status(400).json({ message: error });

    const car = await Car.create({ ...pickCarFields(req.body), owner: req.user.id });
    await Promise.all([
      journaliser(req, "voiture.creee", `a publié ${car.marque} ${car.modele}`, { type: "car", id: car._id }),
      notifierAdmins({
        type: "voiture",
        titre: "Voiture à valider",
        message: `${car.marque} ${car.modele} (${car.ville}) attend votre validation.`,
        lien: "/admin/voitures?statut=en_attente",
      }),
    ]);
    res.status(201).json({ car });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// Une voiture modifiée repasse "en_attente" : l'admin doit la revalider.
export const updateCar = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });

    const error = validateCarInput(req.body);
    if (error) return res.status(400).json({ message: error });

    const avant = await Car.findOne({ _id: id, owner: req.user.id }).select("images");
    if (!avant) return res.status(404).json({ message: "Voiture introuvable." });

    const car = await Car.findOneAndUpdate(
      { _id: id, owner: req.user.id },
      { $set: { ...pickCarFields(req.body), statut: "en_attente" } },
      { returnDocument: "after", runValidators: true }
    );
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });
    // Photos retirées de l'annonce : effacées du disque.
    await nettoyerPhotos(avant.images.filter((url) => !car.images.includes(url)));
    await Promise.all([
      journaliser(req, "voiture.modifiee", `a modifié ${car.marque} ${car.modele}`, { type: "car", id: car._id }),
      // Modifiée → repasse en attente : l'admin doit la revalider.
      notifierAdmins({
        type: "voiture",
        titre: "Voiture modifiée à revalider",
        message: `${car.marque} ${car.modele} a été modifiée par son agence.`,
        lien: "/admin/voitures?statut=en_attente",
      }),
    ]);
    res.json({ car });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

export const deleteCar = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });

    const car = await Car.findOne({ _id: id, owner: req.user.id });
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });

    const enCours = await Booking.exists({
      car: car._id,
      statut: { $in: ACTIVE_STATUTS },
      dateFin: { $gt: today() },
    });
    if (enCours)
      return res
        .status(409)
        .json({ message: "Impossible de supprimer : cette voiture a des réservations en cours." });

    await car.deleteOne();
    await nettoyerPhotos(car.images);
    await journaliser(req, "voiture.supprimee", `a supprimé ${car.marque} ${car.modele}`, { type: "car", id: car._id });
    res.json({ message: "Voiture supprimée." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
