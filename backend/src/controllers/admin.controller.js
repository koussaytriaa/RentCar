import User from "../models/User.js";
import Car, { CAR_STATUTS } from "../models/Car.js";
import Booking, { BOOKING_STATUTS } from "../models/Booking.js";
import Complaint from "../models/Complaint.js";
import Favorite from "../models/Favorite.js";
import Notification from "../models/Notification.js";
import ActivityLog from "../models/ActivityLog.js";
import { isValidId, today } from "../utils/validate.js";
import { nettoyerPhotos, supprimerAvatar, supprimerPiece } from "../utils/uploads.js";
import { lirePagination, lireRecherche, paginer } from "../utils/paginate.js";
import { serieMensuelle } from "../utils/stats.js";
import { notifier } from "../utils/notify.js";
import { journaliser } from "../utils/activity.js";

// [{ _id: "client", count: 3 }, ...] → { client: 3, agence: 0, ... , total }
function countBy(rows, keys) {
  const result = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) if (row._id in result) result[row._id] = row.count;
  result.total = rows.reduce((sum, row) => sum + row.count, 0);
  return result;
}

// Change le statut de plusieurs réservations ET l'ajoute à leur chronologie.
const changerStatuts = (filtre, statut) =>
  Booking.updateMany(filtre, { $set: { statut }, $push: { historique: { statut, date: new Date(), par: "admin" } } });

const OWNER_FIELDS = "nom email telephone suspendu verified photo";

// ---------- Voitures ----------

// GET /api/admin/cars?statut&q&page&limit&sort
export const getAdminCars = async (req, res) => {
  try {
    const { statut } = req.query;
    const filtre = {};
    if (statut !== undefined && statut !== "") {
      if (!CAR_STATUTS.includes(statut)) return res.status(400).json({ message: "Statut invalide." });
      filtre.statut = statut;
    }
    const q = lireRecherche(req.query);
    if (q) {
      const agences = await User.find({ role: "agence", nom: q }).distinct("_id");
      filtre.$or = [{ marque: q }, { modele: q }, { ville: q }, { owner: { $in: agences } }];
    }
    const pagination = lirePagination(req.query, {
      triables: ["updatedAt", "createdAt", "prixParJour", "marque", "statut"],
      triParDefaut: "-updatedAt",
    });
    const [{ items, total, page, pages }, compteurs] = await Promise.all([
      paginer(Car, filtre, pagination, (query) => query.populate("owner", OWNER_FIELDS)),
      Car.aggregate([{ $group: { _id: "$statut", count: { $sum: 1 } } }]),
    ]);
    res.json({ cars: items, total, page, pages, compteurs: countBy(compteurs, CAR_STATUTS) });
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
    ).populate("owner", OWNER_FIELDS);
    if (!car) return res.status(404).json({ message: "Voiture introuvable." });

    const nom = `${car.marque} ${car.modele}`;
    const textes = {
      approuvee: ["Voiture approuvée", `${nom} est maintenant visible dans le catalogue.`],
      refusee: ["Voiture refusée", `${nom} n'a pas été validée. Corrigez l'annonce puis enregistrez-la à nouveau.`],
      en_attente: ["Voiture retirée du catalogue", `${nom} est repassée en attente de validation.`],
    };
    await Promise.all([
      car.owner &&
        notifier(car.owner._id, { type: "voiture", titre: textes[statut][0], message: textes[statut][1], lien: "/agence/voitures" }),
      journaliser(req, `voiture.${statut}`, `a passé ${nom} au statut « ${statut} »`, { type: "car", id: car._id }),
    ]);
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

    const { modifiedCount } = await changerStatuts({ car: car._id, statut: "en_attente" }, "refusee");
    await car.deleteOne();
    await Favorite.deleteMany({ car: car._id });
    await nettoyerPhotos(car.images);

    const nom = `${car.marque} ${car.modele}`;
    await Promise.all([
      notifier(car.owner, { type: "voiture", titre: "Voiture supprimée", message: `${nom} a été supprimée par l'administrateur.`, lien: "/agence/voitures" }),
      journaliser(req, "voiture.supprimee", `a supprimé ${nom} (modération)`, { type: "car", id: car._id }),
    ]);
    res.json({ message: "Voiture supprimée.", demandesRefusees: modifiedCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Statistiques ----------

// GET /api/admin/stats
export const getStats = async (req, res) => {
  try {
    const [users, cars, bookings, revenue, serie, reclamationsOuvertes, suspendus, aVerifier, activite] =
      await Promise.all([
        User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
        Car.aggregate([{ $group: { _id: "$statut", count: { $sum: 1 } } }]),
        Booking.aggregate([{ $group: { _id: "$statut", count: { $sum: 1 } } }]),
        // Chiffre d'affaires = réservations confirmées uniquement.
        Booking.aggregate([
          { $match: { statut: "confirmee" } },
          { $group: { _id: null, total: { $sum: "$prixTotal" } } },
        ]),
        serieMensuelle({ n: 6, avecInscriptions: true }),
        Complaint.countDocuments({ statut: "ouverte" }),
        User.countDocuments({ suspendu: true }),
        // Profils complets pas encore vérifiés : travail en attente pour l'admin.
        User.countDocuments({ role: { $ne: "admin" }, profileComplete: true, verified: false }),
        // Activité récente de l'accueil : sans les connexions (trop nombreuses, visibles dans le journal).
        ActivityLog.find({ action: { $ne: "compte.connexion" } }).sort({ createdAt: -1 }).limit(6),
      ]);

    res.json({
      stats: {
        users: { ...countBy(users, ["client", "agence", "admin"]), suspendus, aVerifier },
        cars: countBy(cars, CAR_STATUTS),
        bookings: countBy(bookings, BOOKING_STATUTS),
        revenue: revenue[0]?.total || 0,
        // Ancien format (6 derniers mois de chiffre d'affaires), gardé pour compatibilité.
        revenuParMois: serie.map((m) => ({ mois: m.mois, total: m.revenu })),
        serie,
        reclamationsOuvertes,
        activite,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Utilisateurs ----------

// GET /api/admin/users?role&etat&q&page&limit&sort
// etat : suspendu | verifie | a_verifier | incomplet. L'admin voit le CIN en clair.
export const getUsers = async (req, res) => {
  try {
    const { role, etat } = req.query;
    const filtre = {};
    if (role !== undefined && role !== "") {
      if (!["client", "agence", "admin"].includes(role)) return res.status(400).json({ message: "Rôle invalide." });
      filtre.role = role;
    }
    const ETATS = {
      suspendu: { suspendu: true },
      verifie: { verified: true },
      a_verifier: { profileComplete: true, verified: false, role: { $ne: "admin" } },
      incomplet: { profileComplete: false },
      correction: { "correction.message": { $exists: true } },
    };
    if (etat !== undefined && etat !== "") {
      if (!ETATS[etat]) return res.status(400).json({ message: "Filtre invalide." });
      Object.assign(filtre, ETATS[etat]);
    }
    const q = lireRecherche(req.query);
    if (q) filtre.$or = [{ nom: q }, { email: q }, { telephone: q }, { cin: q }];

    const pagination = lirePagination(req.query, { triables: ["createdAt", "nom", "email", "role"] });
    const { items, total, page, pages } = await paginer(User, filtre, pagination, (query) =>
      query.select("+cin +pieceIdentite")
    );
    // Le nom du fichier de la pièce d'identité reste côté serveur : seulement sa présence.
    const users = items.map((u) => {
      const { pieceIdentite, ...reste } = u.toJSON();
      return { ...reste, cin: u.cin || "", aPieceIdentite: Boolean(pieceIdentite) };
    });
    res.json({ users, total, page, pages });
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
      ({ modifiedCount: demandes } = await changerStatuts(filtre, statut));
    }
    await journaliser(req, suspendu ? "compte.suspendu" : "compte.reactive",
      `a ${suspendu ? "suspendu" : "réactivé"} le compte de ${user.nom}`, { type: "user", id: user._id });
    if (!suspendu)
      await notifier(user._id, { type: "compte", titre: "Compte réactivé", message: "Votre compte RentCar est de nouveau actif.", lien: "/profil" });
    res.json({ user, demandes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// DELETE /api/admin/users/:id
// Refusé pour un admin, ou si le compte a une location confirmée en cours ou à venir
// (un client attend sa voiture, ou une agence doit la livrer) : suspendez-le d'abord.
// Les demandes en attente sont annulées/refusées. L'historique des locations passées
// est conservé (affiché « Compte supprimé »).
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });

    const user = await User.findById(id).select("+pieceIdentite");
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    if (user.role === "admin")
      return res.status(403).json({ message: "Un compte administrateur ne peut pas être supprimé." });

    const carIds = user.role === "agence" ? await Car.distinct("_id", { owner: user._id }) : [];
    const sesResa = user.role === "client" ? { client: user._id } : { car: { $in: carIds } };

    if (await Booking.exists({ ...sesResa, statut: "confirmee", dateFin: { $gt: today() } }))
      return res.status(409).json({
        message: "Impossible de supprimer : ce compte a une location confirmée en cours ou à venir. Suspendez-le en attendant.",
      });

    await changerStatuts({ ...sesResa, statut: "en_attente" }, user.role === "client" ? "annulee" : "refusee");

    if (user.role === "agence") {
      const cars = await Car.find({ owner: user._id }).select("images");
      await Car.deleteMany({ owner: user._id });
      await Favorite.deleteMany({ car: { $in: carIds } });
      await nettoyerPhotos(cars.flatMap((c) => c.images));
    }
    await Promise.all([
      Favorite.deleteMany({ client: user._id }),
      Notification.deleteMany({ user: user._id }),
      supprimerAvatar(user.photo),
      supprimerPiece(user.pieceIdentite),
    ]);
    await user.deleteOne();

    await journaliser(req, "compte.supprime", `a supprimé le compte de ${user.nom} (${user.role})`, { type: "user", id: user._id });
    res.json({ message: "Compte supprimé.", voituresSupprimees: carIds.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Réservations ----------

// GET /api/admin/bookings?statut&q&page&limit&sort : toutes les réservations.
export const getAdminBookings = async (req, res) => {
  try {
    const { statut } = req.query;
    const filtre = {};
    if (statut !== undefined && statut !== "") {
      if (!BOOKING_STATUTS.includes(statut)) return res.status(400).json({ message: "Statut invalide." });
      filtre.statut = statut;
    }
    const q = lireRecherche(req.query);
    if (q) {
      const [clients, cars] = await Promise.all([
        User.find({ $or: [{ nom: q }, { email: q }] }).distinct("_id"),
        Car.find({ $or: [{ marque: q }, { modele: q }] }).distinct("_id"),
      ]);
      filtre.$or = [{ client: { $in: clients } }, { car: { $in: cars } }, { numeroRecu: q }];
    }
    const pagination = lirePagination(req.query, { triables: ["createdAt", "dateDebut", "prixTotal", "statut"] });
    const [{ items, total, page, pages }, compteurs] = await Promise.all([
      paginer(Booking, filtre, pagination, (query) =>
        query
          .populate({ path: "car", select: "marque modele images ville", populate: { path: "owner", select: "nom" } })
          .populate("client", "nom email photo")
      ),
      Booking.aggregate([{ $group: { _id: "$statut", count: { $sum: 1 } } }]),
    ]);
    const c = countBy(compteurs, BOOKING_STATUTS);
    res.json({ bookings: items, total, page, pages, compteurs: { ...c, tous: c.total } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Journal d'activité ----------

// GET /api/admin/activity?role&action&q&page&limit
export const getActivity = async (req, res) => {
  try {
    const filtre = {};
    if (typeof req.query.role === "string" && ["client", "agence", "admin", "systeme"].includes(req.query.role))
      filtre.role = req.query.role;
    // action=reservation → toutes les actions "reservation.*"
    if (typeof req.query.action === "string" && /^[a-z_]+$/.test(req.query.action))
      filtre.action = new RegExp(`^${req.query.action}\\.`);
    const q = lireRecherche(req.query);
    if (q) filtre.$or = [{ nomActeur: q }, { description: q }];

    const pagination = lirePagination(req.query, { triables: ["createdAt"], limite: 20 });
    const { items, total, page, pages } = await paginer(ActivityLog, filtre, pagination);
    res.json({ logs: items, total, page, pages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

