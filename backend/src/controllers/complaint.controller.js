import Complaint, { COMPLAINT_STATUTS } from "../models/Complaint.js";
import Booking from "../models/Booking.js";
import User from "../models/User.js";
import { isValidId } from "../utils/validate.js";
import { lirePagination, lireRecherche, paginer } from "../utils/paginate.js";
import { notifier, notifierAdmins } from "../utils/notify.js";
import { journaliser } from "../utils/activity.js";

const BOOKING_POPULATE = {
  path: "booking",
  select: "dateDebut dateFin statut prixTotal car",
  populate: { path: "car", select: "marque modele images" },
};
const TRIABLES = ["createdAt", "statut", "updatedAt"];

// ?statut=ouverte|resolue → filtre, ou null si le statut est inconnu.
function filtreStatut(statut) {
  if (statut === undefined || statut === "") return {};
  return COMPLAINT_STATUTS.includes(statut) ? { statut } : null;
}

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

    await Promise.all([
      notifierAdmins({
        type: "reclamation",
        titre: "Nouvelle réclamation",
        message: complaint.message.slice(0, 140),
        lien: "/admin/reclamations?statut=ouverte",
      }),
      journaliser(req, "reclamation.creee", "a ouvert une réclamation", { type: "complaint", id: complaint._id }),
    ]);
    res.status(201).json({ complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/complaints/mine?statut&page&limit
export const getMyComplaints = async (req, res) => {
  try {
    const parStatut = filtreStatut(req.query.statut);
    if (!parStatut) return res.status(400).json({ message: "Statut invalide." });
    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const { items, total, page, pages } = await paginer(
      Complaint,
      { client: req.user.id, ...parStatut },
      pagination,
      (q) => q.populate(BOOKING_POPULATE)
    );
    res.json({ complaints: items, total, page, pages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Admin ----------

// GET /api/complaints?statut&q&page&limit&sort  (q : nom ou e-mail du client, ou texte du message)
export const getComplaints = async (req, res) => {
  try {
    const parStatut = filtreStatut(req.query.statut);
    if (!parStatut) return res.status(400).json({ message: "Statut invalide." });
    const filtre = { ...parStatut };
    const q = lireRecherche(req.query);
    if (q) {
      const clients = await User.find({ $or: [{ nom: q }, { email: q }] }).distinct("_id");
      filtre.$or = [{ client: { $in: clients } }, { message: q }];
    }
    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const [{ items, total, page, pages }, ouvertes] = await Promise.all([
      paginer(Complaint, filtre, pagination, (query) =>
        query.populate("client", "nom email telephone photo").populate(BOOKING_POPULATE)
      ),
      Complaint.countDocuments({ statut: "ouverte" }),
    ]);
    res.json({ complaints: items, total, page, pages, ouvertes });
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
      .populate("client", "nom email telephone photo")
      .populate(BOOKING_POPULATE);
    if (!complaint) return res.status(404).json({ message: "Réclamation introuvable." });

    await Promise.all([
      complaint.client &&
        notifier(complaint.client._id, {
          type: "reclamation",
          titre: complaint.statut === "resolue" ? "Réclamation résolue" : "Réponse à votre réclamation",
          message: complaint.reponse ? complaint.reponse.slice(0, 160) : "Le statut de votre réclamation a changé.",
          lien: "/client/reclamations",
        }),
      journaliser(req, "reclamation.repondue",
        `a ${complaint.statut === "resolue" ? "résolu" : "répondu à"} la réclamation de ${complaint.client?.nom || "un client"}`,
        { type: "complaint", id: complaint._id }),
    ]);
    res.json({ complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
