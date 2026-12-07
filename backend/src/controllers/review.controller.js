import Review from "../models/Review.js";
import Booking from "../models/Booking.js";
import Car from "../models/Car.js";
import { isValidId, today } from "../utils/validate.js";
import { filtreCatalogue } from "../utils/catalogue.js";

const MAX_COMMENTAIRE = 500;
const AVIS_PAR_PAGE = 50;
const CAR_FIELDS = "marque modele images";

function validateReviewInput({ booking, note, commentaire }) {
  if (!isValidId(booking)) return "Réservation invalide.";
  if (!Number.isInteger(note) || note < 1 || note > 5)
    return "La note doit être un nombre entier de 1 à 5.";
  if (commentaire !== undefined && (typeof commentaire !== "string" || commentaire.trim().length > MAX_COMMENTAIRE))
    return `Le commentaire ne doit pas dépasser ${MAX_COMMENTAIRE} caractères.`;
  return null;
}

// ---------- Public ----------

// GET /api/reviews/car/:carId : avis d'une voiture du catalogue + note moyenne et nombre d'avis.
// Seul le prénom/nom du client est montré (jamais son e-mail ni son téléphone).
export const getCarReviews = async (req, res) => {
  try {
    const { carId } = req.params;
    if (!isValidId(carId)) return res.status(400).json({ message: "Identifiant invalide." });

    const car = await Car.findOne({ _id: carId, ...(await filtreCatalogue()) }).select("_id");
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });

    const [reviews, stats] = await Promise.all([
      Review.find({ car: car._id })
        .sort({ createdAt: -1 })
        .limit(AVIS_PAR_PAGE)
        .select("note commentaire createdAt client")
        .populate("client", "nom"),
      Review.statsParVoiture([car._id]),
    ]);
    const { moyenne = 0, nombre = 0 } = stats.get(String(car._id)) || {};
    res.json({ reviews, moyenne, nombre });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Client ----------

// POST /api/reviews  { booking, note, commentaire? }
// Seulement sur sa propre réservation, une fois la location terminée, et une seule fois.
export const createReview = async (req, res) => {
  try {
    const error = validateReviewInput(req.body);
    if (error) return res.status(400).json({ message: error });

    // La réservation d'un autre client répond 404 : on ne révèle pas qu'elle existe.
    const booking = await Booking.findOne({ _id: req.body.booking, client: req.user.id });
    if (!booking) return res.status(404).json({ message: "Réservation introuvable." });

    // Terminée = location confirmée dont le jour du retour est arrivé (ni annulée, ni refusée, ni en attente).
    if (booking.statut !== "confirmee" || booking.dateFin > today())
      return res.status(400).json({
        message: "Réservation non terminée : vous pourrez donner votre avis après le retour de la voiture.",
      });

    if (await Review.exists({ booking: booking._id }))
      return res.status(409).json({ message: "Vous avez déjà donné votre avis sur cette réservation." });

    if (!(await Car.exists({ _id: booking.car })))
      return res.status(404).json({ message: "Cette voiture n'existe plus : impossible de donner un avis." });

    const review = await Review.create({
      client: req.user.id,
      car: booking.car,
      booking: booking._id,
      note: req.body.note,
      commentaire: (req.body.commentaire || "").trim(),
    });
    await review.populate("car", CAR_FIELDS);
    res.status(201).json({ review });
  } catch (err) {
    // Deux envois simultanés : l'index unique sur booking refuse le second.
    if (err.code === 11000)
      return res.status(409).json({ message: "Vous avez déjà donné votre avis sur cette réservation." });
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/reviews/mine
export const getMyReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ client: req.user.id })
      .sort({ createdAt: -1 })
      .populate("car", CAR_FIELDS);
    res.json({ reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Client (son avis) ou admin (tous) ----------

// DELETE /api/reviews/:id : l'auteur de l'avis, ou un administrateur.
// L'avis d'un autre client répond 404.
export const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });

    const filter = req.user.role === "admin" ? { _id: id } : { _id: id, client: req.user.id };
    const review = await Review.findOneAndDelete(filter);
    if (!review) return res.status(404).json({ message: "Avis introuvable." });
    res.json({ message: "Avis supprimé." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Admin ----------

// GET /api/reviews : tous les avis, avec l'auteur et la voiture.
export const getReviews = async (req, res) => {
  try {
    const reviews = await Review.find()
      .sort({ createdAt: -1 })
      .populate("client", "nom email")
      .populate("car", "marque modele");
    res.json({ reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
