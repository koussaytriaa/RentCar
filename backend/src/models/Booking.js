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
  },
  { timestamps: true }
);

bookingSchema.index({ car: 1, statut: 1, dateDebut: 1, dateFin: 1 });
bookingSchema.index({ client: 1 });

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
