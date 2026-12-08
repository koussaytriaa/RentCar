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
    adresse: { type: String, trim: true, default: "", maxlength: 200 },
    // Exclu par l'administrateur : connexion refusée, voitures retirées du catalogue.
    suspendu: { type: Boolean, default: false },

    // ---------- Profil ----------
    // URL de la photo de profil ("/uploads/avatars/<nom>.jpg"), vide = avatar par défaut.
    photo: { type: String, default: "" },
    // Numéro de carte d'identité nationale (8 chiffres). Donnée personnelle : jamais
    // renvoyée sauf demande explicite (.select("+cin")), et seulement au titulaire ou à l'admin.
    cin: { type: String, select: false },
    // Nom du fichier de la pièce d'identité / du permis, rangé dans un dossier PRIVÉ
    // (jamais servi en statique) : lu uniquement par GET /api/users/:id/piece.
    pieceIdentite: { type: String, select: false },
    // Agences : numéro du registre de commerce (RNE) ou matricule fiscal.
    registreCommerce: { type: String, trim: true, default: "" },
    // Calculé par le serveur à chaque mise à jour du profil (voir user.controller.js) :
    // photo + CIN (+ registre de commerce pour une agence). Un client incomplet ne peut pas réserver.
    profileComplete: { type: Boolean, default: false },
    // Badge « vérifié » posé par l'administrateur après contrôle des documents.
    verified: { type: Boolean, default: false },
    // Demande de correction envoyée par l'administrateur ou une agence (ex. « photo de la pièce illisible »).
    // Affichée en bannière dans l'espace de l'utilisateur jusqu'à ce qu'il indique l'avoir faite
    // ou que l'administrateur vérifie le profil. Absente = rien à corriger.
    // auteur : l'admin ou l'agence qui demande (une agence, seulement pour ses clients) ;
    // booking : la réservation d'où vient la demande d'une agence.
    correction: {
      type: new mongoose.Schema(
        {
          message: { type: String, maxlength: 500 },
          date: Date,
          // « demandee » : l'utilisateur doit corriger ; « a_verifier » : l'auteur doit vérifier puis valider.
          statut: { type: String, enum: ["demandee", "a_verifier"], default: "demandee" },
          changements: { type: [String], default: [] }, // ce que l'utilisateur a modifié depuis la demande
          faiteLe: Date, // quand l'utilisateur a indiqué avoir corrigé
          relances: { type: Number, default: 0 }, // nombre de fois où la correction a été refusée
          auteur: { id: mongoose.Schema.Types.ObjectId, nom: String, role: String },
          booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
        },
        { _id: false }
      ),
      default: undefined,
    },
  },
  { timestamps: true }
);

// CIN unique, mais seulement pour les comptes qui en ont un (les anciens comptes n'en ont pas).
userSchema.index({ cin: 1 }, { unique: true, partialFilterExpression: { cin: { $type: "string" } } });
userSchema.index({ role: 1, createdAt: -1 });

export default mongoose.models.User || mongoose.model("User", userSchema);
