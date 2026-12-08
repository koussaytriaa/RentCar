import Favorite from "../models/Favorite.js";
import Car from "../models/Car.js";
import Review from "../models/Review.js";
import { isValidId } from "../utils/validate.js";
import { filtreCatalogue } from "../utils/catalogue.js";

// Toutes les routes sont réservées au client connecté : toujours filtrées par client: req.user.id.

// GET /api/favorites → { favorites: [{ _id, createdAt, car }] }
// Une voiture retirée du catalogue (refusée, agence suspendue, supprimée) reste listée
// avec disponible: false, pour que le client comprenne pourquoi elle n'est plus réservable.
export const getFavorites = async (req, res) => {
  try {
    const favoris = await Favorite.find({ client: req.user.id })
      .sort({ createdAt: -1 })
      .populate({ path: "car", populate: { path: "owner", select: "nom verified" } });

    const enLigne = new Set(
      (await Car.find({ _id: { $in: favoris.map((f) => f.car?._id).filter(Boolean) }, ...(await filtreCatalogue()) }).distinct("_id")).map(String)
    );
    const avis = await Review.statsParVoiture(favoris.map((f) => f.car?._id).filter(Boolean));

    const favorites = favoris.map((f) => ({
      _id: f._id,
      createdAt: f.createdAt,
      car: f.car && {
        ...f.car.toJSON(),
        avis: avis.get(String(f.car._id)) || { moyenne: 0, nombre: 0 },
        disponible: enLigne.has(String(f.car._id)),
      },
    }));
    res.json({ favorites });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/favorites/ids → { ids: ["<carId>", ...] } (cœurs pleins dans le catalogue)
export const getFavoriteIds = async (req, res) => {
  try {
    const ids = await Favorite.find({ client: req.user.id }).distinct("car");
    res.json({ ids: ids.map(String) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/favorites  { car } : seulement une voiture du catalogue. Déjà en favori → 200 (idempotent).
export const addFavorite = async (req, res) => {
  try {
    const { car } = req.body;
    if (!isValidId(car)) return res.status(400).json({ message: "Voiture invalide." });
    if (!(await Car.exists({ _id: car, ...(await filtreCatalogue()) })))
      return res.status(404).json({ message: "Voiture introuvable." });

    await Favorite.updateOne({ client: req.user.id, car }, { $setOnInsert: { client: req.user.id, car } }, { upsert: true });
    res.status(201).json({ message: "Ajoutée aux favoris." });
  } catch (err) {
    if (err.code === 11000) return res.status(201).json({ message: "Ajoutée aux favoris." });
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// DELETE /api/favorites/:carId
export const removeFavorite = async (req, res) => {
  try {
    const { carId } = req.params;
    if (!isValidId(carId)) return res.status(400).json({ message: "Identifiant invalide." });
    await Favorite.deleteOne({ client: req.user.id, car: carId });
    res.json({ message: "Retirée des favoris." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
