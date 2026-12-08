import User from "../models/User.js";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";
import Review from "../models/Review.js";
import Complaint from "../models/Complaint.js";
import ActivityLog from "../models/ActivityLog.js";
import { isValidId } from "../utils/validate.js";
import { journaliser } from "../utils/activity.js";
import { envoyerHistorique, envoyerHistoriqueAgence } from "../utils/documents.js";

// Historique d'un compte en PDF.
// Client :
//  - admin : tout (réservations dans toutes les agences, avis, réclamations, activité du compte) ;
//  - agence : seulement ce qui s'est passé chez elle (réservations et avis sur SES voitures),
//    CIN masqué. Les réservations chez les concurrents ne la regardent pas.
// Agence (admin seulement) : ses voitures, les réservations reçues (qui, quand, quoi),
//    les avis et réclamations sur ses locations, l'activité du compte.
// Chaque téléchargement est inscrit au journal : c'est un document plein de données personnelles.

const VOITURE = { path: "car", select: "marque modele ville owner", populate: { path: "owner", select: "nom" } };

// Ce que le compte a fait et ce qui a été fait sur lui (sans les connexions), 60 dernières lignes.
const journalDu = (user) =>
  ActivityLog.find({ $or: [{ acteur: user._id }, { "cible.id": user._id }], action: { $ne: "compte.connexion" } })
    .sort({ createdAt: -1 })
    .limit(60);

// Historique d'une agence : tout ce qui concerne ses voitures.
async function historiqueAgence(req, res, agence) {
  const cars = await Car.find({ owner: agence._id }).sort({ createdAt: 1 });
  const carIds = cars.map((c) => c._id);
  const [bookings, avis, journal] = await Promise.all([
    Booking.find({ car: { $in: carIds } }).sort({ createdAt: -1 }).populate("car", "marque modele").populate("client", "nom"),
    Review.find({ car: { $in: carIds } }).sort({ createdAt: -1 }).populate("car", "marque modele").populate("client", "nom"),
    journalDu(agence),
  ]);
  const reclamations = await Complaint.find({ booking: { $in: bookings.map((b) => b._id) } })
    .sort({ createdAt: -1 })
    .populate("client", "nom")
    .populate({ path: "booking", select: "car", populate: { path: "car", select: "marque modele" } });

  await journaliser(req, "compte.historique", `a téléchargé l'historique de l'agence ${agence.nom}`, { type: "user", id: agence._id });
  await envoyerHistoriqueAgence(res, { agence, cars, bookings, avis, reclamations, journal });
}

// GET /api/admin/users/:id/historique (client ou agence)
export const getUserHistoryAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    const compte = await User.findById(id).select("+cin");
    if (!compte) return res.status(404).json({ message: "Compte introuvable." });
    if (compte.role === "agence") return await historiqueAgence(req, res, compte);
    if (compte.role !== "client")
      return res.status(400).json({ message: "L'historique est disponible pour les clients et les agences." });

    const client = compte;

    const [bookings, avis, reclamations, journal] = await Promise.all([
      Booking.find({ client: id }).sort({ dateDebut: -1 }).populate(VOITURE),
      Review.find({ client: id }).sort({ createdAt: -1 }).populate("car", "marque modele"),
      Complaint.find({ client: id })
        .sort({ createdAt: -1 })
        .populate({ path: "booking", select: "car", populate: { path: "car", select: "marque modele" } }),
      journalDu(client),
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
