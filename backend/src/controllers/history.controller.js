import User from "../models/User.js";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";
import Review from "../models/Review.js";
import Complaint from "../models/Complaint.js";
import ActivityLog from "../models/ActivityLog.js";
import { isValidId } from "../utils/validate.js";
import { journaliser } from "../utils/activity.js";
import { envoyerHistorique } from "../utils/documents.js";

// Historique d'un client en PDF.
//  - admin : tout (réservations dans toutes les agences, avis, réclamations, activité du compte) ;
//  - agence : seulement ce qui s'est passé chez elle (réservations et avis sur SES voitures),
//    CIN masqué. Les réservations chez les concurrents ne la regardent pas.
// Chaque téléchargement est inscrit au journal : c'est un document plein de données personnelles.

const VOITURE = { path: "car", select: "marque modele ville owner", populate: { path: "owner", select: "nom" } };

// GET /api/admin/users/:id/historique
export const getClientHistoryAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    const client = await User.findById(id).select("+cin");
    if (!client) return res.status(404).json({ message: "Compte introuvable." });
    if (client.role !== "client")
      return res.status(400).json({ message: "L'historique est disponible pour les comptes clients." });

    const [bookings, avis, reclamations, journal] = await Promise.all([
      Booking.find({ client: id }).sort({ dateDebut: -1 }).populate(VOITURE),
      Review.find({ client: id }).sort({ createdAt: -1 }).populate("car", "marque modele"),
      Complaint.find({ client: id })
        .sort({ createdAt: -1 })
        .populate({ path: "booking", select: "car", populate: { path: "car", select: "marque modele" } }),
      // Ce que le client a fait et ce qui a été fait sur son compte (sans les connexions).
      ActivityLog.find({ $or: [{ acteur: client._id }, { "cible.id": client._id }], action: { $ne: "compte.connexion" } })
        .sort({ createdAt: -1 })
        .limit(60),
    ]);

    await journaliser(req, "compte.historique", `a téléchargé l'historique de ${client.nom}`, { type: "user", id: client._id });
    await envoyerHistorique(res, { client, bookings, avis, reclamations, journal });
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/bookings/:id/historique-client (agence)
// On part d'une réservation de l'agence : elle ne peut demander que l'historique de SES clients.
export const getClientHistoryAgency = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(404).json({ message: "Réservation introuvable." });
    const booking = await Booking.findById(id).populate("car", "owner");
    if (!booking || String(booking.car?.owner) !== req.user.id)
      return res.status(404).json({ message: "Réservation introuvable." });

    const client = await User.findById(booking.client).select("+cin");
    if (!client) return res.status(404).json({ message: "Le compte du client a été supprimé." });

    const [agence, carIds] = await Promise.all([
      User.findById(req.user.id).select("nom"),
      Car.find({ owner: req.user.id }).distinct("_id"),
    ]);
    const [bookings, avis] = await Promise.all([
      Booking.find({ client: client._id, car: { $in: carIds } }).sort({ dateDebut: -1 }).populate(VOITURE),
      Review.find({ client: client._id, car: { $in: carIds } }).sort({ createdAt: -1 }).populate("car", "marque modele"),
    ]);

    await journaliser(req, "compte.historique", `a téléchargé l'historique de son client ${client.nom}`, { type: "user", id: client._id });
    await envoyerHistorique(res, { client, bookings, avis, agence: { nom: agence?.nom || "Agence" } });
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ message: "Erreur serveur." });
  }
};
