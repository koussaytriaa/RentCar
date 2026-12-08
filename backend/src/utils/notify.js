import Notification from "../models/Notification.js";
import User from "../models/User.js";

// Crée une notification in-app. Une erreur ici ne doit jamais faire échouer
// l'action principale (la réservation est enregistrée même si la notification rate).
export async function notifier(userId, { type = "compte", titre, message = "", lien = "" }) {
  try {
    if (!userId) return;
    await Notification.create({ user: userId, type, titre, message, lien });
  } catch (err) {
    console.error("Notification non créée :", err.message);
  }
}

// Même message pour tous les administrateurs (ex. nouvelle réclamation).
export async function notifierAdmins(contenu) {
  try {
    const admins = await User.find({ role: "admin" }).distinct("_id");
    await Promise.all(admins.map((id) => notifier(id, contenu)));
  } catch (err) {
    console.error("Notification admin non créée :", err.message);
  }
}
