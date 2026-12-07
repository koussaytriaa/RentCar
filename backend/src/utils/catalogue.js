import User from "../models/User.js";

// Filtre du catalogue public : une voiture est visible (et réservable) si
// l'administrateur l'a approuvée ET si son agence n'est pas suspendue.
// Réactiver l'agence remet ses voitures en ligne sans rien changer d'autre.
export async function filtreCatalogue() {
  const agencesSuspendues = await User.distinct("_id", { role: "agence", suspendu: true });
  return { statut: "approuvee", owner: { $nin: agencesSuspendues } };
}
