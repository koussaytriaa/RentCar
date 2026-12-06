import User from "../models/User.js";
import Car, { CAR_STATUTS } from "../models/Car.js";
import Booking, { BOOKING_STATUTS } from "../models/Booking.js";
import Complaint from "../models/Complaint.js";
import { isValidId } from "../utils/validate.js";

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// [{ _id: "client", count: 3 }, ...] → { client: 3, agence: 0, ... , total }
function countBy(rows, keys) {
  const result = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) if (row._id in result) result[row._id] = row.count;
  result.total = rows.reduce((sum, row) => sum + row.count, 0);
  return result;
}

// GET /api/admin/cars?statut=en_attente|approuvee|refusee
export const getAdminCars = async (req, res) => {
  try {
    const { statut } = req.query;
    const filter = {};
    if (statut !== undefined && statut !== "") {
      if (!CAR_STATUTS.includes(statut)) return res.status(400).json({ message: "Statut invalide." });
      filter.statut = statut;
    }
    const cars = await Car.find(filter)
      .sort({ updatedAt: -1 })
      .populate("owner", "nom email telephone");
    res.json({ cars });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PATCH /api/admin/cars/:id/statut  { statut }
export const updateCarStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { statut } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (!CAR_STATUTS.includes(statut))
      return res.status(400).json({ message: "Statut invalide : en_attente, approuvee ou refusee attendu." });

    const car = await Car.findByIdAndUpdate(
      id,
      { $set: { statut } },
      { returnDocument: "after", runValidators: true }
    ).populate("owner", "nom email telephone");
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });
    res.json({ car });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/admin/stats
export const getStats = async (req, res) => {
  try {
    const now = new Date();
    const depuis = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 5, 1));

    const [users, cars, bookings, revenue, parMois, reclamationsOuvertes] = await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Car.aggregate([{ $group: { _id: "$statut", count: { $sum: 1 } } }]),
      Booking.aggregate([{ $group: { _id: "$statut", count: { $sum: 1 } } }]),
      // Chiffre d'affaires = réservations confirmées uniquement.
      Booking.aggregate([
        { $match: { statut: "confirmee" } },
        { $group: { _id: null, total: { $sum: "$prixTotal" } } },
      ]),
      Booking.aggregate([
        { $match: { statut: "confirmee", dateDebut: { $gte: depuis } } },
        {
          $group: {
            _id: { annee: { $year: "$dateDebut" }, mois: { $month: "$dateDebut" } },
            total: { $sum: "$prixTotal" },
          },
        },
      ]),
      Complaint.countDocuments({ statut: "ouverte" }),
    ]);

    // 6 derniers mois, y compris ceux sans revenu (total 0).
    const revenuParMois = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 5 + i, 1));
      const annee = d.getUTCFullYear();
      const mois = d.getUTCMonth() + 1;
      const row = parMois.find((r) => r._id.annee === annee && r._id.mois === mois);
      return { mois: `${MOIS[mois - 1]} ${String(annee).slice(2)}`, total: row ? row.total : 0 };
    });

    res.json({
      stats: {
        users: countBy(users, ["client", "agence", "admin"]),
        cars: countBy(cars, CAR_STATUTS),
        bookings: countBy(bookings, BOOKING_STATUTS),
        revenue: revenue[0]?.total || 0,
        revenuParMois,
        reclamationsOuvertes,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/admin/users (le mot de passe est exclu par le schéma : select: false)
export const getUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
