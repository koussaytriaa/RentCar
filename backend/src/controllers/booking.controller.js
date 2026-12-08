import Booking, { ACTIVE_STATUTS, BOOKING_STATUTS, numeroDeRecu } from "../models/Booking.js";
import Car from "../models/Car.js";
import User from "../models/User.js";
import Review from "../models/Review.js";
import Complaint from "../models/Complaint.js";
import { isValidId, parseDay, today, daysBetween } from "../utils/validate.js";
import { filtreCatalogue } from "../utils/catalogue.js";
import { lirePagination, lireRecherche, paginer } from "../utils/paginate.js";
import { masquerCin } from "../utils/cin.js";
import { notifier } from "../utils/notify.js";
import { journaliser } from "../utils/activity.js";
import { correctionPublique, demanderCorrection, ERREUR_MESSAGE, lireMessageCorrection, redemanderCorrection, statutCorrection, validerCorrection } from "../utils/correction.js";
import { envoyerRecu, envoyerCsv, envoyerExportPdf, prix, jour, STATUTS as STATUT_LIBELLES } from "../utils/documents.js";

const MAX_JOURS = 90;
const MAX_EXPORT = 5000;
const CAR_FIELDS = "marque modele images ville prixParJour carburant boite owner";
const TRIABLES = ["createdAt", "dateDebut", "prixTotal", "statut"];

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

// Ce qu'une agence voit de son client : CIN masqué (12****78), jamais en clair.
export const clientPourAgence = (c) =>
  c && {
    _id: c._id,
    nom: c.nom,
    email: c.email,
    telephone: c.telephone,
    photo: c.photo,
    verified: c.verified,
    cin: masquerCin(c.cin),
  };

// Nombre de réservations par statut (pastilles de filtre « Confirmées (3) »).
async function compterParStatut(filtre) {
  const rows = await Booking.aggregate([{ $match: filtre }, { $group: { _id: "$statut", n: { $sum: 1 } } }]);
  const compteurs = Object.fromEntries(BOOKING_STATUTS.map((s) => [s, 0]));
  for (const r of rows) compteurs[r._id] = r.n;
  compteurs.tous = rows.reduce((s, r) => s + r.n, 0);
  return compteurs;
}

// ?statut=confirmee → filtre ; renvoie une erreur si le statut est inconnu.
function filtreStatut(statut) {
  if (statut === undefined || statut === "") return {};
  if (!BOOKING_STATUTS.includes(statut)) return null;
  return { statut };
}

// ---------- Client ----------

// POST /api/bookings  { car, dateDebut, dateFin }
export const createBooking = async (req, res) => {
  try {
    // Profil incomplet (photo + CIN) → réservation refusée avec un message clair.
    const moi = await User.findById(req.user.id).select("nom profileComplete");
    if (!moi?.profileComplete)
      return res.status(403).json({
        message: "Complétez votre profil (photo et numéro de CIN) avant de réserver.",
        code: "PROFIL_INCOMPLET",
      });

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
      historique: [{ statut: "en_attente", par: "client" }],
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

    // Confirmation in-app pour le client, alerte pour l'agence, ligne de journal.
    const voiture = `${car.marque} ${car.modele}`;
    await Promise.all([
      notifier(req.user.id, {
        type: "reservation",
        titre: "Demande de réservation envoyée",
        message: `${voiture}, du ${jour(debut)} au ${jour(fin)} (${prix(booking.prixTotal)}). L'agence va répondre.`,
        lien: `/client/reservations/${booking._id}`,
      }),
      notifier(car.owner, {
        type: "reservation",
        titre: "Nouvelle demande de réservation",
        message: `${moi.nom} souhaite louer ${voiture} du ${jour(debut)} au ${jour(fin)}.`,
        lien: `/agence/reservations?statut=en_attente`,
      }),
      journaliser(req, "reservation.creee", `a demandé ${voiture} (${jours} j)`, { type: "booking", id: booking._id }),
    ]);

    await booking.populate("car", CAR_FIELDS);
    res.status(201).json({ booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/bookings/mine?statut&q&page&limit&sort
export const getMyBookings = async (req, res) => {
  try {
    const parStatut = filtreStatut(req.query.statut);
    if (!parStatut) return res.status(400).json({ message: "Statut invalide." });

    const base = { client: req.user.id };
    const filtre = { ...base, ...parStatut };
    // Recherche sur la marque ou le modèle de la voiture.
    const q = lireRecherche(req.query);
    if (q) filtre.car = { $in: await Car.find({ $or: [{ marque: q }, { modele: q }] }).distinct("_id") };

    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const [{ items, total, page, pages }, compteurs] = await Promise.all([
      paginer(Booking, filtre, pagination, (query) =>
        query.populate({ path: "car", select: CAR_FIELDS, populate: { path: "owner", select: "nom telephone" } })
      ),
      compterParStatut(base),
    ]);
    res.json({ bookings: items, total, page, pages, compteurs });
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
    booking.historique.push({ statut: "annulee", par: "client" });
    await booking.save();
    await booking.populate("car", CAR_FIELDS);

    const voiture = booking.car ? `${booking.car.marque} ${booking.car.modele}` : "une voiture";
    await Promise.all([
      booking.car &&
        notifier(booking.car.owner, {
          type: "reservation",
          titre: "Réservation annulée par le client",
          message: `La location de ${voiture} du ${jour(booking.dateDebut)} est annulée.`,
          lien: "/agence/reservations",
        }),
      journaliser(req, "reservation.annulee", `a annulé sa réservation de ${voiture}`, { type: "booking", id: booking._id }),
    ]);
    res.json({ booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Détail et reçu (client, agence ou admin) ----------

// Charge une réservation que l'utilisateur connecté a le droit de voir, sinon null :
// le client voit les siennes, l'agence celles de ses voitures, l'admin toutes.
async function chargerAutorisee(id, user) {
  if (!isValidId(id)) return null;
  const booking = await Booking.findById(id)
    .populate({ path: "car", select: CAR_FIELDS, populate: { path: "owner", select: "nom telephone email photo verified" } })
    .populate("client", "nom email telephone photo verified correction +cin +pieceIdentite");
  if (!booking) return null;
  if (user.role === "admin") return booking;
  if (user.role === "client" && String(booking.client?._id) === user.id) return booking;
  if (user.role === "agence" && booking.car && String(booking.car.owner?._id) === user.id) return booking;
  return null;
}

// GET /api/bookings/:id → { booking, avis, reclamations }
export const getBooking = async (req, res) => {
  try {
    const booking = await chargerAutorisee(req.params.id, req.user);
    if (!booking) return res.status(404).json({ message: "Réservation introuvable." });

    const [avis, reclamations] = await Promise.all([
      Review.findOne({ booking: booking._id }).select("note commentaire createdAt"),
      Complaint.find({ booking: booking._id }).sort({ createdAt: -1 }).select("message statut reponse createdAt"),
    ]);

    const data = booking.toJSON();
    // CIN du client : en clair pour lui-même et l'admin, masqué pour l'agence.
    if (data.client) {
      data.client.cin =
        req.user.role === "agence" ? masquerCin(booking.client.cin) : booking.client.cin || "";
      // Demande de correction en cours : l'agence ne voit que la sienne.
      const c = booking.client.correction;
      const visible = c?.message && (req.user.role !== "agence" || String(c.auteur?.id) === req.user.id);
      data.client.correction = visible ? correctionPublique(c) : null;
      // Le nom du fichier de la pièce ne sort jamais ; sa présence seulement, et pour l'agence
      // uniquement pendant SA demande de correction (pour pouvoir la vérifier).
      const aPiece = Boolean(booking.client.pieceIdentite);
      delete data.client.pieceIdentite;
      data.client.aPieceIdentite = req.user.role === "agence" ? Boolean(visible && aPiece) : aPiece;
    }
    res.json({ booking: data, avis, reclamations });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/bookings/:id/receipt → PDF « Reçu de réservation » (réservation confirmée uniquement).
export const getReceipt = async (req, res) => {
  try {
    const booking = await chargerAutorisee(req.params.id, req.user);
    if (!booking) return res.status(404).json({ message: "Réservation introuvable." });
    if (booking.statut !== "confirmee")
      return res.status(400).json({ message: "Le reçu est disponible une fois la réservation confirmée." });

    // Anciennes réservations confirmées avant l'ajout des reçus : numéro attribué maintenant.
    if (!booking.numeroRecu) {
      booking.numeroRecu = numeroDeRecu(booking);
      await Booking.updateOne({ _id: booking._id }, { $set: { numeroRecu: booking.numeroRecu } });
    }
    await envoyerRecu(res, booking);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/bookings/:id/correction  { message } (agence)
// L'agence demande à SON client de corriger son profil (ex. « permis illisible »).
// Seulement pour une réservation en attente ou confirmée sur une de ses voitures.
export const requestClientCorrection = async (req, res) => {
  try {
    const message = lireMessageCorrection(req.body);
    if (!message) return res.status(400).json({ message: ERREUR_MESSAGE });

    const booking = await chargerAutorisee(req.params.id, req.user);
    if (!booking) return res.status(404).json({ message: "Réservation introuvable." });
    if (!ACTIVE_STATUTS.includes(booking.statut))
      return res.status(400).json({ message: "Possible seulement pour une réservation en attente ou confirmée." });

    const client = await User.findById(booking.client?._id);
    if (!client) return res.status(404).json({ message: "Le compte du client a été supprimé." });

    await demanderCorrection(req, client, message, { auteurNom: booking.car.owner?.nom || "Agence", booking: booking._id });
    res.json({ correction: correctionPublique(client.correction) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/bookings/:id/correction/valider             (agence)
// POST /api/bookings/:id/correction/redemander { message } (agence)
// L'agence vérifie la correction qu'ELLE a demandée, une fois le client l'ayant signalée faite.
async function correctionDeLAgence(req, res) {
  const booking = await chargerAutorisee(req.params.id, req.user);
  if (!booking) return void res.status(404).json({ message: "Réservation introuvable." });
  const client = await User.findById(booking.client?._id);
  if (!client) return void res.status(404).json({ message: "Le compte du client a été supprimé." });
  if (String(client.correction?.auteur?.id) !== req.user.id)
    return void res.status(404).json({ message: "Aucune demande de correction de votre agence pour ce client." });
  if (statutCorrection(client.correction) !== "a_verifier")
    return void res.status(400).json({ message: "Le client n'a pas encore indiqué avoir corrigé son profil." });
  return client;
}

export const validateClientCorrection = async (req, res) => {
  try {
    const client = await correctionDeLAgence(req, res);
    if (!client) return;
    await validerCorrection(req, client);
    res.json({ correction: null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

export const rejectClientCorrection = async (req, res) => {
  try {
    const message = lireMessageCorrection(req.body);
    if (!message) return res.status(400).json({ message: ERREUR_MESSAGE });
    const client = await correctionDeLAgence(req, res);
    if (!client) return;
    await redemanderCorrection(req, client, message);
    res.json({ correction: correctionPublique(client.correction) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Agence ----------

// Identifiants des voitures de l'agence connectée.
const mesVoitures = (agenceId) => Car.find({ owner: agenceId }).distinct("_id");

// Recherche « Karim » ou « Polo » : nom/e-mail du client, ou marque/modèle de la voiture.
async function filtreRecherche(q, carIds) {
  const [clients, cars] = await Promise.all([
    User.find({ $or: [{ nom: q }, { email: q }] }).distinct("_id"),
    Car.find({ ...(carIds && { _id: { $in: carIds } }), $or: [{ marque: q }, { modele: q }] }).distinct("_id"),
  ]);
  return { $or: [{ client: { $in: clients } }, { car: { $in: cars } }, { numeroRecu: q }] };
}

// GET /api/bookings/agence?statut&q&page&limit&sort : réservations des voitures de l'agence.
export const getAgencyBookings = async (req, res) => {
  try {
    const parStatut = filtreStatut(req.query.statut);
    if (!parStatut) return res.status(400).json({ message: "Statut invalide." });

    const carIds = await mesVoitures(req.user.id);
    const base = { car: { $in: carIds } };
    const filtre = { ...base, ...parStatut };
    const q = lireRecherche(req.query);
    if (q) Object.assign(filtre, await filtreRecherche(q, carIds));

    const pagination = lirePagination(req.query, { triables: TRIABLES, limite: 10 });
    const [{ items, total, page, pages }, compteurs] = await Promise.all([
      paginer(Booking, filtre, pagination, (query) =>
        query.populate("car", CAR_FIELDS).populate("client", "nom email telephone photo verified +cin")
      ),
      compterParStatut(base),
    ]);
    const bookings = items.map((b) => ({ ...b.toJSON(), client: clientPourAgence(b.client) }));
    res.json({ bookings, total, page, pages, compteurs });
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

    const booking = await Booking.findById(id).populate("car", "owner marque modele");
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
      booking.numeroRecu = numeroDeRecu(booking);
    }

    booking.statut = statut;
    booking.historique.push({ statut, par: "agence" });
    await booking.save();

    const voiture = `${booking.car.marque} ${booking.car.modele}`;
    const confirmee = statut === "confirmee";
    await Promise.all([
      notifier(booking.client, {
        type: "reservation",
        titre: confirmee ? "Réservation confirmée" : "Réservation refusée",
        message: confirmee
          ? `${voiture} est à vous du ${jour(booking.dateDebut)} au ${jour(booking.dateFin)}. Votre reçu PDF est disponible.`
          : `L'agence n'a pas pu accepter votre demande pour ${voiture}. Essayez d'autres dates ou une autre voiture.`,
        lien: `/client/reservations/${booking._id}`,
      }),
      journaliser(req, `reservation.${statut}`, `a ${confirmee ? "confirmé" : "refusé"} une réservation de ${voiture}`, {
        type: "booking",
        id: booking._id,
      }),
    ]);

    await booking.populate([
      { path: "car", select: CAR_FIELDS },
      { path: "client", select: "nom email telephone photo verified +cin" },
    ]);
    res.json({ booking: { ...booking.toJSON(), client: clientPourAgence(booking.client) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/bookings/agence/calendrier?mois=2026-12
// Voitures de l'agence + réservations actives qui touchent ce mois.
export const getAgencyCalendar = async (req, res) => {
  try {
    const mois = typeof req.query.mois === "string" && /^\d{4}-\d{2}$/.test(req.query.mois)
      ? req.query.mois
      : today().toISOString().slice(0, 7);
    const debut = parseDay(`${mois}-01`);
    if (!debut) return res.status(400).json({ message: "Mois invalide (format AAAA-MM)." });
    const fin = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() + 1, 1));

    const cars = await Car.find({ owner: req.user.id }).sort({ marque: 1, modele: 1 }).select("marque modele images statut ville");
    const bookings = await Booking.find({
      car: { $in: cars.map((c) => c._id) },
      statut: { $in: ACTIVE_STATUTS },
      dateDebut: { $lt: fin },
      dateFin: { $gt: debut },
    })
      .select("car client dateDebut dateFin statut prixTotal")
      .populate("client", "nom");
    res.json({ mois, cars, bookings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Export (agence : ses réservations, admin : toutes) ----------

// GET /api/bookings/export?format=csv|pdf&statut=&q=
export const exportBookings = async (req, res) => {
  try {
    const format = req.query.format === "pdf" ? "pdf" : "csv";
    const parStatut = filtreStatut(req.query.statut);
    if (!parStatut) return res.status(400).json({ message: "Statut invalide." });

    const agence = req.user.role === "agence";
    const carIds = agence ? await mesVoitures(req.user.id) : null;
    const filtre = { ...(agence && { car: { $in: carIds } }), ...parStatut };
    const q = lireRecherche(req.query);
    if (q) Object.assign(filtre, await filtreRecherche(q, carIds));

    const bookings = await Booking.find(filtre)
      .sort({ createdAt: -1 })
      .limit(MAX_EXPORT)
      .populate("car", "marque modele ville")
      .populate("client", "nom email");

    const date = today().toISOString().slice(0, 10);
    const nomFichier = `reservations-${date}.${format}`;
    await journaliser(req, "reservation.export", `a exporté ${bookings.length} réservation(s) en ${format.toUpperCase()}`);

    if (format === "csv") return envoyerCsv(res, bookings, nomFichier);
    const moi = await User.findById(req.user.id).select("nom");
    await envoyerExportPdf(res, bookings, {
      titre: agence ? `Réservations - ${moi?.nom || "Agence"}` : "Réservations - toutes les agences",
      sousTitre: `Exporté le ${jour(new Date())}${parStatut.statut ? ` - statut : ${STATUT_LIBELLES[parStatut.statut]}` : ""}`,
      nomFichier,
    });
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ message: "Erreur serveur." });
  }
};
