import mongoose from "mongoose";

// Avis laissé par un client sur une location terminée : un seul par réservation.
const reviewSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
    note: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: "La note doit être un nombre entier." },
    },
    commentaire: { type: String, default: "", trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

reviewSchema.index({ car: 1, createdAt: -1 });
reviewSchema.index({ client: 1 });

// Note moyenne (arrondie à 0,1) et nombre d'avis pour une liste de voitures.
// Renvoie une Map "id de voiture" → { moyenne, nombre } ; une voiture sans avis n'y figure pas.
reviewSchema.statics.statsParVoiture = async function (carIds) {
  const rows = await this.aggregate([
    { $match: { car: { $in: carIds } } },
    { $group: { _id: "$car", moyenne: { $avg: "$note" }, nombre: { $sum: 1 } } },
  ]);
  return new Map(
    rows.map((r) => [String(r._id), { moyenne: Math.round(r.moyenne * 10) / 10, nombre: r.nombre }])
  );
};

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
