import mongoose from "mongoose";

// Journal d'activité : qui a fait quoi, et quand. Lu seulement par l'administrateur.
// Le nom et le rôle sont recopiés : la ligne reste lisible même si le compte est supprimé.
const activityLogSchema = new mongoose.Schema(
  {
    acteur: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    nomActeur: { type: String, default: "Système" },
    role: { type: String, default: "systeme" },
    // Code court et stable, utile pour filtrer (ex. "reservation.confirmee").
    action: { type: String, required: true },
    // Phrase en français affichée dans le tableau.
    description: { type: String, required: true, maxlength: 300 },
    cible: {
      type: { type: String, default: "" }, // "booking", "car", "user"...
      id: { type: mongoose.Schema.Types.ObjectId },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ action: 1 });

export default mongoose.models.ActivityLog || mongoose.model("ActivityLog", activityLogSchema);
