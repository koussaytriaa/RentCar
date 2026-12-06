import Complaint, { COMPLAINT_STATUTS } from "../models/Complaint.js";
import Booking from "../models/Booking.js";
import { isValidId } from "../utils/validate.js";

const BOOKING_POPULATE = {
  path: "booking",
  select: "dateDebut dateFin statut prixTotal car",
  populate: { path: "car", select: "marque modele" },
};

// ---------- Client ----------

// POST /api/complaints  { booking, message }
export const createComplaint = async (req, res) => {
  try {
    const { booking: bookingId, message } = req.body;
    if (!isValidId(bookingId)) return res.status(400).json({ message: "Réservation invalide." });
    if (typeof message !== "string" || message.trim().length < 10 || message.trim().length > 1000)
      return res
        .status(400)
        .json({ message: "Le message doit contenir entre 10 et 1000 caractères." });

    // On ne peut se plaindre que de ses propres réservations.
    const booking = await Booking.findOne({ _id: bookingId, client: req.user.id });
    if (!booking) return res.status(404).json({ message: "Réservation introuvable." });

    if (await Complaint.exists({ booking: booking._id, statut: "ouverte" }))
      return res
        .status(409)
        .json({ message: "Une réclamation est déjà ouverte pour cette réservation." });

    const complaint = await Complaint.create({
      booking: booking._id,
      client: req.user.id,
      message: message.trim(),
    });
    await complaint.populate(BOOKING_POPULATE);
    res.status(201).json({ complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/complaints/mine
export const getMyComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find({ client: req.user.id })
      .sort({ createdAt: -1 })
      .populate(BOOKING_POPULATE);
    res.json({ complaints });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Admin ----------

// GET /api/complaints?statut=ouverte|resolue
export const getComplaints = async (req, res) => {
  try {
    const { statut } = req.query;
    const filter = {};
    if (statut !== undefined && statut !== "") {
      if (!COMPLAINT_STATUTS.includes(statut))
        return res.status(400).json({ message: "Statut invalide." });
      filter.statut = statut;
    }
    const complaints = await Complaint.find(filter)
      .sort({ createdAt: -1 })
      .populate("client", "nom email telephone")
      .populate(BOOKING_POPULATE);
    res.json({ complaints });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PATCH /api/complaints/:id  { statut?, reponse? }
export const updateComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const { statut, reponse } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (statut === undefined && reponse === undefined)
      return res.status(400).json({ message: "Rien à modifier : statut ou reponse attendu." });
    if (statut !== undefined && !COMPLAINT_STATUTS.includes(statut))
      return res.status(400).json({ message: "Statut invalide : ouverte ou resolue attendu." });
    if (reponse !== undefined && (typeof reponse !== "string" || reponse.length > 1000))
      return res.status(400).json({ message: "La réponse ne doit pas dépasser 1000 caractères." });

    const updates = {};
    if (statut !== undefined) updates.statut = statut;
    if (reponse !== undefined) updates.reponse = reponse.trim();

    const complaint = await Complaint.findByIdAndUpdate(
      id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    )
      .populate("client", "nom email telephone")
      .populate(BOOKING_POPULATE);
    if (!complaint) return res.status(404).json({ message: "Réclamation introuvable." });
    res.json({ complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
