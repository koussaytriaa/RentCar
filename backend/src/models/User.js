import mongoose from "mongoose";

export const ROLES = ["client", "agence", "admin"];

const userSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Toujours le hash bcrypt. Exclu des requêtes par défaut (select: false).
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "client" },
    telephone: { type: String, trim: true, default: "" },
    // Exclu par l'administrateur : connexion refusée, voitures retirées du catalogue.
    suspendu: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
