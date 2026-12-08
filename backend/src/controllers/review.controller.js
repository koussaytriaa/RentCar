import Review from "../models/Review.js";
import Booking from "../models/Booking.js";
import Car from "../models/Car.js";
import { isValidId, today } from "../utils/validate.js";
import { filtreCatalogue } from "../utils/catalogue.js";
import { lirePagination, lireRecherche, paginer } from "../utils/paginate.js";
import { notifier } from "../utils/notify.js";
import { journaliser } from "../utils/activity.js";
import User from "../models/User.js";

const TRIABLES = ["createdAt", "note"];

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
        .populate("client", "nom photo"),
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
    await review.populate("car", `${CAR_FIELDS} owner`);
    await Promise.all([
      notifier(review.car.owner, {
        type: "avis",
        titre: `Nouvel avis : ${review.note}/5`,
        message: `${review.car.marque} ${review.car.modele}${review.commentaire ? ` - « ${review.commentaire.slice(0, 100)} »` : ""}`,
        lien: "/agence/avis",
      }),
      journaliser(req, "avis.cree", `a noté ${review.car.marque} ${review.car.modele} ${review.note}/5`, { type: "review", id: review._id }),
    ]);
    res.status(201).json({ review });
  } catch (err) {
    // Deux envois simultanés : l'index unique sur booking refuse le second.
    if (err.code === 11000)
      return res.status(409).json({ message: "Vous avez déjà donné votre avis sur cette réservation." });
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/reviews/mine?page&limit&sort → { reviews, total, page, pages, aNoter }
export const getMyReviews = async (req, res) => {
  try {
    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const [{ items, total, page, pages }, dejaNotees] = await Promise.all([
      paginer(Review, { client: req.user.id }, pagination, (q) => q.populate("car", CAR_FIELDS)),
      Review.find({ client: req.user.id }).distinct("booking"),
    ]);
    // Locations terminées pas encore notées (bloc « À noter » de la page Mes avis).
    const aNoter = await Booking.find({
      client: req.user.id,
      statut: "confirmee",
      dateFin: { $lte: today() },
      _id: { $nin: dejaNotees },
    })
      .sort({ dateFin: -1 })
      .limit(6)
      .populate("car", CAR_FIELDS);
    res.json({ reviews: items, total, page, pages, aNoter: aNoter.filter((b) => b.car) });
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
    await journaliser(req, "avis.supprime",
      req.user.role === "admin" ? "a supprimé un avis (modération)" : "a supprimé son avis", { type: "review", id: review._id });
    if (req.user.role === "admin")
      await notifier(review.client, {
        type: "avis",
        titre: "Avis retiré par la modération",
        message: "Un de vos avis ne respectait pas les règles de RentCar et a été supprimé.",
        lien: "/client/avis",
      });
    res.json({ message: "Avis supprimé." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Admin ----------

// Filtre commun : ?note=1..5 et ?q= (commentaire, nom du client, marque/modèle).
async function filtreAvis(query, base = {}) {
  const filtre = { ...base };
  const note = Number(query.note);
  if (Number.isInteger(note) && note >= 1 && note <= 5) filtre.note = note;
  const q = lireRecherche(query);
  if (q) {
    const [clients, cars] = await Promise.all([
      User.find({ nom: q }).distinct("_id"),
      Car.find({ $or: [{ marque: q }, { modele: q }] }).distinct("_id"),
    ]);
    filtre.$or = [{ commentaire: q }, { client: { $in: clients } }, { car: { $in: cars } }];
  }
  return filtre;
}

// GET /api/reviews?q&note&page&limit&sort : tous les avis, avec l'auteur et la voiture.
export const getReviews = async (req, res) => {
  try {
    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const { items, total, page, pages } = await paginer(Review, await filtreAvis(req.query), pagination, (q) =>
      q.populate("client", "nom email photo").populate("car", "marque modele images")
    );
    res.json({ reviews: items, total, page, pages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Agence ----------

// GET /api/reviews/agence?q&note&page&limit&sort : avis reçus sur les voitures de l'agence,
// avec la note moyenne globale et la répartition par nombre d'étoiles.
export const getAgencyReviews = async (req, res) => {
  try {
    const carIds = await Car.find({ owner: req.user.id }).distinct("_id");
    const base = { car: { $in: carIds } };
    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const [{ items, total, page, pages }, repartition] = await Promise.all([
      paginer(Review, await filtreAvis(req.query, base), pagination, (q) =>
        q.populate("client", "nom photo").populate("car", "marque modele images")
      ),
      Review.aggregate([{ $match: base }, { $group: { _id: "$note", n: { $sum: 1 } } }]),
    ]);
    const etoiles = [5, 4, 3, 2, 1].map((n) => ({ note: n, nombre: repartition.find((r) => r._id === n)?.n || 0 }));
    const nombre = etoiles.reduce((s, e) => s + e.nombre, 0);
    const moyenne = nombre ? Math.round((etoiles.reduce((s, e) => s + e.note * e.nombre, 0) / nombre) * 10) / 10 : 0;
    res.json({ reviews: items, total, page, pages, resume: { moyenne, nombre, etoiles } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
