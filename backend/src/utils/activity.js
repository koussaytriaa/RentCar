import ActivityLog from "../models/ActivityLog.js";
import User from "../models/User.js";

// Ajoute une ligne au journal d'activité.
//   journaliser(req, "reservation.confirmee", "a confirmé la réservation de Karim", { type: "booking", id })
// `req.user` (rempli par le middleware protect) donne l'auteur ; pour une inscription
// ou une connexion, on passe l'utilisateur directement dans `acteur`.
// Comme les notifications, une erreur de journal ne fait jamais échouer la requête.
export async function journaliser(req, action, description, cible = {}, acteur = null) {
  try {
    const id = acteur?._id || req?.user?.id;
    let nom = acteur?.nom;
    let role = acteur?.role || req?.user?.role || "systeme";
    if (id && !nom) {
      const u = await User.findById(id).select("nom role");
      nom = u?.nom;
      role = u?.role || role;
    }
    await ActivityLog.create({
      acteur: id || undefined,
      nomActeur: nom || "Système",
      role,
      action,
      description,
      cible: { type: cible.type || "", id: cible.id || undefined },
    });
  } catch (err) {
    console.error("Journal d'activité :", err.message);
  }
}
