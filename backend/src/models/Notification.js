import mongoose from "mongoose";

export const NOTIFICATION_TYPES = ["reservation", "voiture", "reclamation", "avis", "compte"];

// Message in-app affiché sous la cloche de la barre du haut.
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: "compte" },
    titre: { type: String, required: true, maxlength: 120 },
    message: { type: String, default: "", maxlength: 500 },
    // Page du site à ouvrir au clic (ex. "/client/reservations/<id>").
    lien: { type: String, default: "" },
    lu: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, lu: 1, createdAt: -1 });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
