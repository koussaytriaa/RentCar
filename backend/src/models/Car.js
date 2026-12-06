import mongoose from "mongoose";

export const CARBURANTS = ["Essence", "Diesel", "Hybride", "Électrique"];
export const BOITES = ["Manuelle", "Automatique"];
export const CAR_STATUTS = ["en_attente", "approuvee", "refusee"];

const carSchema = new mongoose.Schema(
  {
    marque: { type: String, required: true, trim: true, maxlength: 40 },
    modele: { type: String, required: true, trim: true, maxlength: 60 },
    annee: { type: Number, required: true, min: 1990, max: 2100 },
    prixParJour: { type: Number, required: true, min: 1 },
    ville: { type: String, required: true, trim: true, maxlength: 60 },
    carburant: { type: String, enum: CARBURANTS, required: true },
    boite: { type: String, enum: BOITES, required: true },
    places: { type: Number, required: true, min: 1, max: 9 },
    images: { type: [String], default: [] },
    description: { type: String, default: "", trim: true, maxlength: 1500 },
    statut: { type: String, enum: CAR_STATUTS, default: "en_attente" },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

carSchema.index({ statut: 1, ville: 1 });
carSchema.index({ owner: 1 });

export default mongoose.models.Car || mongoose.model("Car", carSchema);
