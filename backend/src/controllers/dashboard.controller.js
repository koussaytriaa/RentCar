import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Car, { CAR_STATUTS } from "../models/Car.js";
import Review from "../models/Review.js";
import Favorite from "../models/Favorite.js";
import Complaint from "../models/Complaint.js";
import User from "../models/User.js";
import { today, daysBetween } from "../utils/validate.js";
import { serieMensuelle, revenuEntre } from "../utils/stats.js";

// Chiffres des pages d'accueil des espaces client et agence.
// (L'accueil admin utilise GET /api/admin/stats.)

const CAR_FIELDS = "marque modele images ville prixParJour";

// ---------- Client ----------

// GET /api/dashboard/client
export const getClientDashboard = async (req, res) => {
  try {
    const client = new mongoose.Types.ObjectId(req.user.id);
    const auj = today();

    const [actives, depense, prochain, enCours, recentes, favoris, avis, reclamations, moi] = await Promise.all([
      // Réservations actives : en attente ou confirmées, pas encore terminées.
      Booking.countDocuments({ client, statut: { $in: ["en_attente", "confirmee"] }, dateFin: { $gt: auj } }),
      Booking.aggregate([
        { $match: { client, statut: "confirmee" } },
        { $group: { _id: null, total: { $sum: "$prixTotal" }, n: { $sum: 1 } } },
      ]),
      // Prochain départ : la première location confirmée qui n'a pas encore commencé.
      Booking.findOne({ client, statut: "confirmee", dateDebut: { $gte: auj } })
        .sort({ dateDebut: 1 })
        .populate({ path: "car", select: CAR_FIELDS, populate: { path: "owner", select: "nom telephone" } }),
      Booking.findOne({ client, statut: "confirmee", dateDebut: { $lte: auj }, dateFin: { $gt: auj } })
        .populate("car", CAR_FIELDS),
      Booking.find({ client }).sort({ createdAt: -1 }).limit(5).populate("car", CAR_FIELDS),
      Favorite.countDocuments({ client }),
      Review.countDocuments({ client }),
      Complaint.countDocuments({ client, statut: "ouverte" }),
      User.findById(client).select("profileComplete verified"),
    ]);

    res.json({
      stats: {
        actives,
        totalDepense: depense[0]?.total || 0,
        locationsConfirmees: depense[0]?.n || 0,
        prochainDepart: prochain,
        joursAvantDepart: prochain ? daysBetween(auj, prochain.dateDebut) : null,
        enCours,
        recentes,
        favoris,
        avis,
        reclamationsOuvertes: reclamations,
        profileComplete: Boolean(moi?.profileComplete),
        verified: Boolean(moi?.verified),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Agence ----------

// GET /api/dashboard/agence
export const getAgencyDashboard = async (req, res) => {
  try {
    const owner = new mongoose.Types.ObjectId(req.user.id);
    const carIds = await Car.find({ owner }).distinct("_id");
    const mesResa = { car: { $in: carIds } };
    const auj = today();
    const debutMois = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth(), 1));
    const debutMoisSuivant = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth() + 1, 1));
    const debutMoisPrecedent = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth() - 1, 1));

    const [voitures, enAttente, moisCourant, moisPrecedent, enCours, serie, demandes, departs, notes] = await Promise.all([
      Car.aggregate([{ $match: { owner } }, { $group: { _id: "$statut", n: { $sum: 1 } } }]),
      Booking.countDocuments({ ...mesResa, statut: "en_attente" }),
      revenuEntre(mesResa, debutMois, debutMoisSuivant),
      revenuEntre(mesResa, debutMoisPrecedent, debutMois),
      Booking.countDocuments({ ...mesResa, statut: "confirmee", dateDebut: { $lte: auj }, dateFin: { $gt: auj } }),
      serieMensuelle({ filtre: mesResa, n: 6 }),
      // Demandes à traiter, les plus anciennes d'abord (premier arrivé, premier servi).
      Booking.find({ ...mesResa, statut: "en_attente" }).sort({ createdAt: 1 }).limit(5)
        .populate("car", CAR_FIELDS).populate("client", "nom photo verified"),
      Booking.find({ ...mesResa, statut: "confirmee", dateDebut: { $gte: auj } }).sort({ dateDebut: 1 }).limit(5)
        .populate("car", CAR_FIELDS).populate("client", "nom photo telephone"),
      Review.aggregate([{ $match: mesResa }, { $group: { _id: null, moyenne: { $avg: "$note" }, n: { $sum: 1 } } }]),
    ]);

    const parStatut = Object.fromEntries(CAR_STATUTS.map((s) => [s, voitures.find((v) => v._id === s)?.n || 0]));
    res.json({
      stats: {
        voitures: { ...parStatut, total: carIds.length },
        demandesEnAttente: enAttente,
        revenuMois: moisCourant.total,
        locationsMois: moisCourant.n,
        revenuMoisPrecedent: moisPrecedent.total,
        locationsEnCours: enCours,
        note: { moyenne: notes[0] ? Math.round(notes[0].moyenne * 10) / 10 : 0, nombre: notes[0]?.n || 0 },
        serie,
        demandes,
        departs,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/dashboard/agence/revenus?annee=2026
// Revenus mois par mois sur une année + classement des voitures.
export const getAgencyRevenue = async (req, res) => {
  try {
    const owner = new mongoose.Types.ObjectId(req.user.id);
    const anneeCourante = today().getUTCFullYear();
    const annee = Number(req.query.annee) || anneeCourante;
    if (!Number.isInteger(annee) || annee < 2000 || annee > anneeCourante + 1)
      return res.status(400).json({ message: "Année invalide." });

    const carIds = await Car.find({ owner }).distinct("_id");
    const mesResa = { car: { $in: carIds } };
    const debut = new Date(Date.UTC(annee, 0, 1));
    const fin = new Date(Date.UTC(annee + 1, 0, 1));

    const [serie, parVoiture, annees] = await Promise.all([
      serieMensuelle({ filtre: mesResa, annee }),
      Booking.aggregate([
        { $match: { ...mesResa, statut: "confirmee", dateDebut: { $gte: debut, $lt: fin } } },
        {
          $group: {
            _id: "$car",
            locations: { $sum: 1 },
            revenu: { $sum: "$prixTotal" },
            jours: { $sum: { $divide: [{ $subtract: ["$dateFin", "$dateDebut"] }, 86400000] } },
          },
        },
        { $sort: { revenu: -1 } },
        { $lookup: { from: "cars", localField: "_id", foreignField: "_id", as: "car" } },
        { $project: { locations: 1, revenu: 1, jours: 1, car: { $first: "$car" } } },
        { $project: { locations: 1, revenu: 1, jours: 1, "car._id": 1, "car.marque": 1, "car.modele": 1, "car.images": 1 } },
      ]),
      // Années où l'agence a eu au moins une location confirmée (menu déroulant).
      Booking.aggregate([
        { $match: { ...mesResa, statut: "confirmee" } },
        { $group: { _id: { $year: "$dateDebut" } } },
        { $sort: { _id: -1 } },
      ]),
    ]);

    const total = serie.reduce((s, m) => s + m.revenu, 0);
    const locations = serie.reduce((s, m) => s + m.locations, 0);
    const listeAnnees = [...new Set([anneeCourante, ...annees.map((a) => a._id)])].sort((a, b) => b - a);
    res.json({
      annee,
      annees: listeAnnees,
      total,
      locations,
      panierMoyen: locations ? Math.round(total / locations) : 0,
      serie,
      parVoiture,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
