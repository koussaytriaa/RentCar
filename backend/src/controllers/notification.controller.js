import Notification from "../models/Notification.js";
import { isValidId } from "../utils/validate.js";
import { lirePagination, paginer } from "../utils/paginate.js";

// Chaque utilisateur ne voit et ne modifie que SES notifications (user: req.user.id).

// GET /api/notifications?lu=false&page&limit → { notifications, total, page, pages, nonLues }
export const getNotifications = async (req, res) => {
  try {
    const filtre = { user: req.user.id };
    if (req.query.lu === "false") filtre.lu = false;
    if (req.query.lu === "true") filtre.lu = true;
    const pagination = lirePagination(req.query, { triables: ["createdAt"], limite: 15 });
    const [{ items, total, page, pages }, nonLues] = await Promise.all([
      paginer(Notification, filtre, pagination),
      Notification.countDocuments({ user: req.user.id, lu: false }),
    ]);
    res.json({ notifications: items, total, page, pages, nonLues });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// GET /api/notifications/count → { nonLues } (pastille de la cloche, interrogée régulièrement)
export const getUnreadCount = async (req, res) => {
  try {
    res.json({ nonLues: await Notification.countDocuments({ user: req.user.id, lu: false }) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PATCH /api/notifications/:id/lu
export const markRead = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: "Identifiant invalide." });
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: { lu: true } },
      { returnDocument: "after" }
    );
    if (!notification) return res.status(404).json({ message: "Notification introuvable." });
    res.json({ notification });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PATCH /api/notifications/tout-lu
export const markAllRead = async (req, res) => {
  try {
    const { modifiedCount } = await Notification.updateMany({ user: req.user.id, lu: false }, { $set: { lu: true } });
    res.json({ message: "Toutes les notifications sont lues.", modifiees: modifiedCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// DELETE /api/notifications/:id
export const deleteNotification = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: "Identifiant invalide." });
    const supprimee = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!supprimee) return res.status(404).json({ message: "Notification introuvable." });
    res.json({ message: "Notification supprimée." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
