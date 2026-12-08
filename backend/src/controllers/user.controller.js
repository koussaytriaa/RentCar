import bcrypt from "bcryptjs";
import multer from "multer";
import User from "../models/User.js";
import { isValidId, PHONE_REGEX } from "../utils/validate.js";
import { CIN_REGEX, REGISTRE_REGEX } from "../utils/cin.js";
import {
  formatPhoto,
  enregistrerAvatar,
  supprimerAvatar,
  enregistrerPiece,
  supprimerPiece,
  cheminPiece,
  MIME_PHOTO,
} from "../utils/uploads.js";
import { journaliser } from "../utils/activity.js";
import { notifier } from "../utils/notify.js";
import {
  correctionPublique,
  demanderCorrection,
  ERREUR_MESSAGE,
  lireMessageCorrection,
  noterChangements,
  redemanderCorrection,
  signalerCorrectionFaite,
  statutCorrection,
  validerCorrection,
} from "../utils/correction.js";

// ---------- Outils ----------

// Profil complet = photo + CIN (+ registre de commerce pour une agence).
// Recalculé à chaque modification du profil : c'est le serveur qui décide, pas le formulaire.
export const estProfilComplet = (u) =>
  Boolean(u.photo && u.cin && (u.role !== "agence" || u.registreCommerce));

// Ce que le titulaire voit de son propre compte (CIN en clair : c'est le sien).
// Le nom du fichier de la pièce d'identité n'est jamais renvoyé, seulement sa présence.
export const profilPrive = (u) => ({
  id: u._id,
  nom: u.nom,
  email: u.email,
  role: u.role,
  telephone: u.telephone,
  adresse: u.adresse,
  photo: u.photo,
  cin: u.cin || "",
  registreCommerce: u.registreCommerce,
  aPieceIdentite: Boolean(u.pieceIdentite),
  profileComplete: u.profileComplete,
  verified: u.verified,
  correction: correctionPublique(u.correction),
  createdAt: u.createdAt,
});

const lireMoi = (id) => User.findById(id).select("+cin +pieceIdentite");

// Réception d'une image en mémoire (vérifiée ensuite par ses premiers octets).
const recevoirImage = (champ, maxMo) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMo * 1024 * 1024, files: 1 } }).single(champ);

function erreurEnvoi(err, maxMo, champ) {
  if (err.code === "LIMIT_FILE_SIZE") return `L'image doit faire ${maxMo} Mo au maximum.`;
  if (err.code === "LIMIT_UNEXPECTED_FILE") return `Une seule image, envoyée dans le champ « ${champ} ».`;
  return "Envoi de l'image invalide.";
}

// ---------- Mon profil ----------

// GET /api/users/me
export const getMe = async (req, res) => {
  try {
    const user = await lireMoi(req.user.id);
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    res.json({ user: profilPrive(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

function validateProfileInput({ nom, telephone, adresse, cin, registreCommerce }, role) {
  if (nom !== undefined && (typeof nom !== "string" || nom.trim().length < 2 || nom.trim().length > 80))
    return "Le nom doit contenir entre 2 et 80 caractères.";
  if (telephone !== undefined && telephone !== "" &&
      (typeof telephone !== "string" || !PHONE_REGEX.test(telephone.trim())))
    return "Numéro de téléphone invalide (8 chiffres minimum, ex. +216 20 123 456).";
  if (role === "agence" && telephone !== undefined && !String(telephone).trim())
    return "Le téléphone est obligatoire pour une agence.";
  if (adresse !== undefined && (typeof adresse !== "string" || adresse.trim().length > 200))
    return "L'adresse ne doit pas dépasser 200 caractères.";
  if (cin !== undefined && cin !== "" && (typeof cin !== "string" || !CIN_REGEX.test(cin.trim())))
    return "Le numéro de CIN doit contenir exactement 8 chiffres.";
  if (registreCommerce !== undefined && registreCommerce !== "") {
    if (role !== "agence") return "Seule une agence renseigne un registre de commerce.";
    if (typeof registreCommerce !== "string" || !REGISTRE_REGEX.test(registreCommerce.trim()))
      return "Registre de commerce invalide : 6 à 20 caractères (lettres, chiffres, / ou -).";
  }
  return null;
}

// PUT /api/users/me  { nom?, telephone?, adresse?, cin?, registreCommerce? }
// Liste blanche : l'e-mail, le rôle, verified et profileComplete ne se modifient pas ici.
export const updateMe = async (req, res) => {
  try {
    const user = await lireMoi(req.user.id);
    if (!user) return res.status(404).json({ message: "Compte introuvable." });

    const error = validateProfileInput(req.body, user.role);
    if (error) return res.status(400).json({ message: error });

    const { nom, telephone, adresse, cin, registreCommerce } = req.body;
    // Ce qui change réellement (noté sur une demande de correction en cours).
    const differe = (valeur, actuelle) => valeur !== undefined && valeur.trim() !== (actuelle || "");
    const changements = [
      differe(nom, user.nom) && "Nom",
      differe(telephone, user.telephone) && "Téléphone",
      differe(adresse, user.adresse) && "Adresse",
      differe(cin, user.cin) && "Numéro de CIN",
      user.role === "agence" && differe(registreCommerce, user.registreCommerce) && "Registre de commerce",
    ].filter(Boolean);

    if (nom !== undefined) user.nom = nom.trim();
    if (telephone !== undefined) user.telephone = telephone.trim();
    if (adresse !== undefined) user.adresse = adresse.trim();
    if (registreCommerce !== undefined && user.role === "agence") user.registreCommerce = registreCommerce.trim();

    if (cin !== undefined) {
      const nouveau = cin.trim() || undefined; // "" → CIN retiré
      if (nouveau !== user.cin) {
        if (nouveau && (await User.exists({ cin: nouveau, _id: { $ne: user._id } })))
          return res.status(409).json({ message: "Ce numéro de CIN est déjà utilisé par un autre compte." });
        user.cin = nouveau;
        // Une identité modifiée doit être revérifiée par l'administrateur.
        user.verified = false;
      }
    }

    user.profileComplete = estProfilComplet(user);
    noterChangements(user, changements);
    await user.save();
    await journaliser(req, "profil.modifie", "a modifié son profil", { type: "user", id: user._id });
    res.json({ user: profilPrive(user) });
  } catch (err) {
    // Deux comptes enregistrant le même CIN au même moment : l'index unique tranche.
    if (err.code === 11000)
      return res.status(409).json({ message: "Ce numéro de CIN est déjà utilisé par un autre compte." });
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// PUT /api/users/me/password  { currentPassword, newPassword }
export const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== "string" || !currentPassword)
      return res.status(400).json({ message: "Saisissez votre mot de passe actuel." });
    if (typeof newPassword !== "string" || newPassword.length < 6)
      return res.status(400).json({ message: "Le nouveau mot de passe doit contenir au moins 6 caractères." });
    if (Buffer.byteLength(newPassword, "utf8") > 72)
      return res.status(400).json({ message: "Le nouveau mot de passe est trop long (72 caractères maximum)." });
    if (newPassword === currentPassword)
      return res.status(400).json({ message: "Le nouveau mot de passe doit être différent de l'actuel." });

    const user = await User.findById(req.user.id).select("+password");
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    // Vérification du mot de passe actuel : un ordinateur resté ouvert ne suffit pas.
    if (!(await bcrypt.compare(currentPassword, user.password)))
      return res.status(400).json({ message: "Mot de passe actuel incorrect." });

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    await journaliser(req, "profil.mot_de_passe", "a changé son mot de passe", { type: "user", id: user._id });
    res.json({ message: "Mot de passe modifié." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/users/me/correction-faite : l'utilisateur indique avoir fait la correction demandée.
// Refusé s'il n'a rien modifié depuis la demande. La demande passe « à vérifier » :
// c'est l'auteur (agence ou admin) qui la valide, pas l'utilisateur.
export const markCorrectionDone = async (req, res) => {
  try {
    const user = await lireMoi(req.user.id);
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    const erreur = await signalerCorrectionFaite(req, user);
    if (erreur) return res.status(400).json({ message: erreur });
    res.json({ user: profilPrive(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/users/me/photo  (multipart, champ "photo", 3 Mo max)
export const uploadAvatar = (req, res) => {
  recevoirImage("photo", 3)(req, res, async (err) => {
    if (err) return res.status(400).json({ message: erreurEnvoi(err, 3, "photo") });
    try {
      if (!req.file) return res.status(400).json({ message: "Aucune image reçue." });
      const ext = formatPhoto(req.file.buffer);
      if (!ext) return res.status(400).json({ message: "Formats acceptés : JPEG, PNG ou WebP." });

      const user = await lireMoi(req.user.id);
      if (!user) return res.status(404).json({ message: "Compte introuvable." });

      const ancienne = user.photo;
      user.photo = await enregistrerAvatar(req.file.buffer, ext);
      user.profileComplete = estProfilComplet(user);
      noterChangements(user, ["Photo de profil"]);
      await user.save();
      await supprimerAvatar(ancienne);
      res.json({ user: profilPrive(user) });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Erreur serveur." });
    }
  });
};

// DELETE /api/users/me/photo : retour à l'avatar par défaut.
export const deleteAvatar = async (req, res) => {
  try {
    const user = await lireMoi(req.user.id);
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    const ancienne = user.photo;
    user.photo = "";
    user.profileComplete = estProfilComplet(user);
    noterChangements(user, ["Photo de profil"]);
    await user.save();
    await supprimerAvatar(ancienne);
    res.json({ user: profilPrive(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/users/me/piece  (multipart, champ "piece", 5 Mo max) : photo de la CIN ou du permis.
export const uploadPiece = (req, res) => {
  recevoirImage("piece", 5)(req, res, async (err) => {
    if (err) return res.status(400).json({ message: erreurEnvoi(err, 5, "piece") });
    try {
      if (!req.file) return res.status(400).json({ message: "Aucune image reçue." });
      const ext = formatPhoto(req.file.buffer);
      if (!ext) return res.status(400).json({ message: "Formats acceptés : JPEG, PNG ou WebP." });

      const user = await lireMoi(req.user.id);
      if (!user) return res.status(404).json({ message: "Compte introuvable." });

      const ancienne = user.pieceIdentite;
      user.pieceIdentite = await enregistrerPiece(req.file.buffer, ext);
      user.verified = false; // nouveau document → nouvelle vérification
      noterChangements(user, ["Pièce d'identité"]);
      await user.save();
      await supprimerPiece(ancienne);
      await journaliser(req, "profil.piece", "a envoyé une pièce d'identité", { type: "user", id: user._id });
      res.json({ user: profilPrive(user) });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Erreur serveur." });
    }
  });
};

// ---------- Titulaire ou admin ----------

// GET /api/users/:id/piece : renvoie l'image de la pièce d'identité.
// Seuls le titulaire et un administrateur y ont accès ; pour les autres → 404.
export const getPiece = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });

    const user = await User.findById(id).select("+pieceIdentite");
    // Le titulaire, un admin, ou l'agence qui lui a demandé une correction (tant qu'elle est ouverte :
    // elle doit pouvoir vérifier le document). Pour tous les autres → 404.
    const autorise =
      req.user.role === "admin" ||
      req.user.id === id ||
      (req.user.role === "agence" && user?.correction?.message && String(user.correction.auteur?.id) === req.user.id);
    if (!autorise) return res.status(404).json({ message: "Document introuvable." });
    const chemin = cheminPiece(user?.pieceIdentite);
    if (!chemin) return res.status(404).json({ message: "Document introuvable." });

    // Donnée sensible : jamais mise en cache, ni par le navigateur ni par un proxy.
    res.setHeader("Cache-Control", "no-store, private");
    res.type(MIME_PHOTO[chemin.split(".").pop()]);
    res.sendFile(chemin, (err) => {
      if (err && !res.headersSent) res.status(404).json({ message: "Document introuvable." });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// ---------- Admin ----------

// PUT /api/users/:id/verify  { verified: true | false }
export const verifyUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { verified } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (typeof verified !== "boolean")
      return res.status(400).json({ message: "Le champ verified doit valoir true ou false." });

    const user = await User.findById(id).select("+cin");
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    if (verified && !user.profileComplete)
      return res.status(400).json({ message: "Profil incomplet (photo ou CIN manquant) : impossible de le vérifier." });

    user.verified = verified;
    // Profil validé par l'admin : sa propre demande de correction est close.
    // (Une demande d'agence reste : c'est à l'agence de vérifier ce qu'elle a demandé.)
    if (verified && user.correction?.auteur?.role !== "agence") user.correction = undefined;
    await user.save();

    await journaliser(req, verified ? "compte.verifie" : "compte.non_verifie",
      `${verified ? "a vérifié" : "a retiré la vérification de"} le profil de ${user.nom}`, { type: "user", id: user._id });
    if (verified)
      await notifier(user._id, {
        type: "compte",
        titre: "Profil vérifié",
        message: "L'équipe RentCar a vérifié votre identité. Le badge « vérifié » apparaît sur votre compte.",
        lien: "/profil",
      });
    else
      await notifier(user._id, {
        type: "compte",
        titre: "Vérification retirée",
        message: "Votre profil n'est plus marqué « vérifié ». Vérifiez vos informations ou contactez l'équipe RentCar.",
        lien: "/profil",
      });
    res.json({ user: { ...user.toJSON(), cin: user.cin || "" } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};


// POST /api/users/:id/correction  { message } : l'admin demande une correction du profil
// (ex. « Photo de la pièce illisible »). L'utilisateur reçoit une notification.
export const requestCorrection = async (req, res) => {
  try {
    const { id } = req.params;
    const message = lireMessageCorrection(req.body);
    if (!isValidId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (!message) return res.status(400).json({ message: ERREUR_MESSAGE });

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "Compte introuvable." });
    if (user.role === "admin") return res.status(400).json({ message: "Impossible de contacter un administrateur ici." });

    // Gardée sur le compte : l'utilisateur la voit en bannière tant qu'elle n'est pas traitée.
    const admin = await User.findById(req.user.id).select("nom");
    await demanderCorrection(req, user, message, { auteurNom: admin?.nom || "RentCar" });
    res.json({ message: "Demande envoyée." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// POST /api/users/:id/correction/valider        (admin) : la correction est conforme.
// POST /api/users/:id/correction/redemander { message } (admin) : à refaire.
// L'admin peut aussi trancher une demande faite par une agence.
async function chargerCorrectionAVerifier(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) return void res.status(400).json({ message: "Identifiant invalide." });
  const user = await User.findById(id);
  if (!user) return void res.status(404).json({ message: "Compte introuvable." });
  if (statutCorrection(user.correction) !== "a_verifier")
    return void res.status(400).json({ message: "Aucune correction à vérifier pour ce compte." });
  return user;
}

export const validateCorrection = async (req, res) => {
  try {
    const user = await chargerCorrectionAVerifier(req, res);
    if (!user) return;
    await validerCorrection(req, user);
    res.json({ correction: null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

export const rejectCorrection = async (req, res) => {
  try {
    const message = lireMessageCorrection(req.body);
    if (!message) return res.status(400).json({ message: ERREUR_MESSAGE });
    const user = await chargerCorrectionAVerifier(req, res);
    if (!user) return;
    await redemanderCorrection(req, user, message);
    res.json({ correction: user.correction });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
