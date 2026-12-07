import User from "../models/User.js";
import Car, { CAR_STATUTS } from "../models/Car.js";
import Booking, { BOOKING_STATUTS } from "../models/Booking.js";
import Complaint from "../models/Complaint.js";
import { isValidId, today } from "../utils/validate.js";
import { nettoyerPhotos } from "../utils/uploads.js";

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
      .populate("owner", "nom email telephone suspendu");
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
    ).populate("owner", "nom email telephone suspendu");
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });
    res.json({ car });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// DELETE /api/admin/cars/:id
// Une location confirmée en cours ou à venir protège la voiture : un client compte
// dessus. Les demandes en attente sont refusées ; les locations passées restent
// dans l'historique (affichées "Voiture supprimée").
export const deleteCar = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });

    const car = await Car.findById(id);
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });

    const louee = await Booking.exists({ car: car._id, statut: "confirmee", dateFin: { $gt: today() } });
    if (louee)
      return res.status(409).json({
        message:
          "Impossible de supprimer : une location confirmée est en cours ou à venir. Retirez la voiture du catalogue pour bloquer les nouvelles demandes.",
      });

    const { modifiedCount } = await Booking.updateMany(
      { car: car._id, statut: "en_attente" },
      { $set: { statut: "refusee" } }
    );
    await car.deleteOne();
    await nettoyerPhotos(car.images);
    res.json({ message: "Voiture supprimée.", demandesRefusees: modifiedCount });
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

    const [users, cars, bookings, revenue, parMois, reclamationsOuvertes, suspendus] = await Promise.all([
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
      User.countDocuments({ suspendu: true }),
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
        users: { ...countBy(users, ["client", "agence", "admin"]), suspendus },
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

// PATCH /api/admin/users/:id/suspension  { suspendu: true | false }
// Suspendre = exclure sans effacer l'historique : connexion refusée, sessions
// ouvertes coupées (protect relit le compte), voitures d'une agence hors catalogue.
// Les demandes en attente ne restent pas bloquées : celles du client sont annulées,
// celles adressées à l'agence sont refusées. Les locations confirmées sont conservées.
export const setUserSuspension = async (req, res) => {
  try {
    const { id } = req.params;
    const { suspendu } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (typeof suspendu !== "boolean")
      return res.status(400).json({ message: "Le champ suspendu doit valoir true ou false." });

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    if (user.role === "admin")
      return res.status(403).json({ message: "Un compte administrateur ne peut pas être suspendu." });

    user.suspendu = suspendu;
    await user.save();

    let demandes = 0;
    if (suspendu) {
      const filtre =
        user.role === "client"
          ? { client: user._id, statut: "en_attente" }
          : { car: { $in: await Car.distinct("_id", { owner: user._id }) }, statut: "en_attente" };
      const statut = user.role === "client" ? "annulee" : "refusee";
      ({ modifiedCount: demandes } = await Booking.updateMany(filtre, { $set: { statut } }));
    }
    res.json({ user, demandes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
