import Booking, { ACTIVE_STATUTS } from "../models/Booking.js";
import Car from "../models/Car.js";
import { isValidId, parseDay, today, daysBetween } from "../utils/validate.js";
import { filtreCatalogue } from "../utils/catalogue.js";

const MAX_JOURS = 90;
const CAR_FIELDS = "marque modele images ville prixParJour carburant boite";

// Vérifie l'entrée et renvoie { error } ou { debut, fin, jours }.
function validateBookingInput({ car, dateDebut, dateFin }) {
  if (!isValidId(car)) return { error: "Voiture invalide." };
  const debut = parseDay(dateDebut);
  const fin = parseDay(dateFin);
  if (!debut || !fin) return { error: "Les dates doivent être au format AAAA-MM-JJ." };
  if (debut < today()) return { error: "La date de départ ne peut pas être dans le passé." };
  if (fin <= debut) return { error: "La date de retour doit être après la date de départ." };
  const jours = daysBetween(debut, fin);
  if (jours > MAX_JOURS) return { error: `Durée maximale : ${MAX_JOURS} jours.` };
  return { debut, fin, jours };
}

// ---------- Client ----------

// POST /api/bookings  { car, dateDebut, dateFin }
export const createBooking = async (req, res) => {
  try {
    const { error, debut, fin, jours } = validateBookingInput(req.body);
    if (error) return res.status(400).json({ message: error });

    // Seulement une voiture du catalogue : approuvée, et agence non suspendue.
    const car = await Car.findOne({ _id: req.body.car, ...(await filtreCatalogue()) });
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });

    // Chevauchement : début < fin existante ET fin > début existant.
    const conflict = await Booking.exists({
      car: car._id,
      statut: { $in: ACTIVE_STATUTS },
      dateDebut: { $lt: fin },
      dateFin: { $gt: debut },
    });
    if (conflict)
      return res.status(409).json({ message: "Cette voiture est déjà réservée sur ces dates." });

    const booking = await Booking.create({
      car: car._id,
      client: req.user.id,
      dateDebut: debut,
      dateFin: fin,
      prixTotal: jours * car.prixParJour,
    });

    // Deux demandes simultanées peuvent toutes deux passer la vérification ci-dessus
    // (MongoDB autonome : pas de transaction). Après l'insertion, on relit : si une
    // réservation plus ancienne (_id plus petit) chevauche, la nôtre est retirée.
    const plusAncienne = await Booking.exists({
      _id: { $lt: booking._id },
      car: car._id,
      statut: { $in: ACTIVE_STATUTS },
      dateDebut: { $lt: fin },
      dateFin: { $gt: debut },
    });
    if (plusAncienne) {
      await Booking.deleteOne({ _id: booking._id });
      return res.status(409).json({ message: "Cette voiture est déjà réservée sur ces dates." });
    }

    await booking.populate("car", CAR_FIELDS);
    res.status(201).json({ booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/bookings/mine
export const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ client: req.user.id })
      .sort({ createdAt: -1 })
      .populate({ path: "car", select: CAR_FIELDS, populate: { path: "owner", select: "nom telephone" } });
    res.json({ bookings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PATCH /api/bookings/:id/annuler : ses propres réservations. Une demande en attente
// s'annule toujours ; une location confirmée, seulement avant le jour du départ.
export const cancelBooking = async (req, res) => {
  try {
    if (!isValidId(req.params.id))
      return res.status(400).json({ message: "Identifiant invalide." });

    const booking = await Booking.findOne({ _id: req.params.id, client: req.user.id });
    if (!booking) return res.status(404).json({ message: "Réservation introuvable." });
    if (!ACTIVE_STATUTS.includes(booking.statut))
      return res.status(400).json({ message: "Cette réservation ne peut plus être annulée." });
    if (booking.statut === "confirmee" && booking.dateDebut < today())
      return res.status(400).json({ message: "Impossible d'annuler une location déjà commencée." });

    booking.statut = "annulee";
    await booking.save();
    await booking.populate("car", CAR_FIELDS);
    res.json({ booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Agence ----------

// GET /api/bookings/agence : réservations portant sur les voitures de l'agence.
export const getAgencyBookings = async (req, res) => {
  try {
    const carIds = await Car.find({ owner: req.user.id }).distinct("_id");
    const bookings = await Booking.find({ car: { $in: carIds } })
      .sort({ createdAt: -1 })
      .populate("car", CAR_FIELDS)
      .populate("client", "nom email telephone");
    res.json({ bookings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PATCH /api/bookings/:id/statut  { statut: "confirmee" | "refusee" }
export const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { statut } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (!["confirmee", "refusee"].includes(statut))
      return res.status(400).json({ message: "Statut invalide : confirmee ou refusee attendu." });

    const booking = await Booking.findById(id).populate("car", "owner");
    // Réservation d'une voiture d'une autre agence → 404 (on ne révèle pas qu'elle existe).
    if (!booking || !booking.car || booking.car.owner.toString() !== req.user.id)
      return res.status(404).json({ message: "Réservation introuvable." });
    if (booking.statut !== "en_attente")
      return res.status(400).json({ message: "Seules les réservations en attente peuvent être traitées." });

    if (statut === "confirmee") {
      // Une demande dont le départ est passé ne peut plus être confirmée (pas de revenu fictif).
      if (booking.dateDebut < today())
        return res.status(400).json({ message: "Le jour de départ est passé : refusez cette demande." });
      // Dernier contrôle avant de confirmer : aucune autre location confirmée sur ces dates.
      const conflit = await Booking.exists({
        _id: { $ne: booking._id },
        car: booking.car._id,
        statut: "confirmee",
        dateDebut: { $lt: booking.dateFin },
        dateFin: { $gt: booking.dateDebut },
      });
      if (conflit)
        return res.status(409).json({ message: "Une location confirmée occupe déjà ces dates." });
    }

    booking.statut = statut;
    await booking.save();
    await booking.populate([
      { path: "car", select: CAR_FIELDS },
      { path: "client", select: "nom email telephone" },
    ]);
    res.json({ booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
