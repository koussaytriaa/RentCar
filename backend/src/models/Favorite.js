import mongoose from "mongoose";

// Voiture mise de côté par un client (bouton cœur). Une seule fois par couple client/voiture.
const favoriteSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true },
  },
  { timestamps: true }
);

favoriteSchema.index({ client: 1, car: 1 }, { unique: true });

export default mongoose.models.Favorite || mongoose.model("Favorite", favoriteSchema);
