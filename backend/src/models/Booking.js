import mongoose from "mongoose";

export const BOOKING_STATUTS = ["en_attente", "confirmee", "annulee", "refusee"];
// Une réservation "active" bloque la voiture sur ses dates.
export const ACTIVE_STATUTS = ["en_attente", "confirmee"];

const bookingSchema = new mongoose.Schema(
  {
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Jours calendaires stockés à minuit UTC. dateFin = jour du retour (exclu du prix).
    dateDebut: { type: Date, required: true },
    dateFin: { type: Date, required: true },
    prixTotal: { type: Number, required: true, min: 0 },
    statut: { type: String, enum: BOOKING_STATUTS, default: "en_attente" },
    // Numéro du reçu, attribué quand l'agence confirme (ex. "RC-20261208-4F2A1C").
    numeroRecu: { type: String, default: "" },
    // Chronologie affichée sur la page détail : chaque changement de statut, sa date, son auteur.
    historique: [
      {
        _id: false,
        statut: { type: String, enum: BOOKING_STATUTS, required: true },
        date: { type: Date, default: Date.now },
        par: { type: String, enum: ["client", "agence", "admin", "systeme"], default: "systeme" },
      },
    ],
  },
  { timestamps: true }
);

bookingSchema.index({ car: 1, statut: 1, dateDebut: 1, dateFin: 1 });
bookingSchema.index({ client: 1, createdAt: -1 });

// Numéro de reçu lisible et unique : date de confirmation + fin de l'identifiant MongoDB.
export function numeroDeRecu(booking, date = new Date()) {
  const jour = date.toISOString().slice(0, 10).replaceAll("-", "");
  return `RC-${jour}-${String(booking._id).slice(-6).toUpperCase()}`;
}

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
