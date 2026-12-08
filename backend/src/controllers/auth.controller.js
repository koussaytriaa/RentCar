import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User, { ROLES } from "../models/User.js";
import { EMAIL_REGEX, PHONE_REGEX } from "../utils/validate.js";
import { journaliser } from "../utils/activity.js";
import { notifier } from "../utils/notify.js";
import { correctionPublique } from "../utils/correction.js";

// Hash factice : quand l'e-mail est inconnu, on compare quand même un mot de passe
// pour que la réponse prenne le même temps (on ne révèle pas si le compte existe).
const DUMMY_HASH = bcrypt.hashSync("rentcar-dummy-password", 10);

const makeToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

export const publicUser = (u) => ({
  id: u._id,
  nom: u.nom,
  email: u.email,
  role: u.role,
  telephone: u.telephone,
  photo: u.photo || "",
  profileComplete: Boolean(u.profileComplete),
  verified: Boolean(u.verified),
  correction: correctionPublique(u.correction),
});

function validateSignupInput({ nom, email, password, telephone, role }) {
  if (typeof nom !== "string" || nom.trim().length < 2 || nom.trim().length > 80)
    return "Le nom doit contenir entre 2 et 80 caractères.";
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim()))
    return "Adresse e-mail invalide.";
  if (typeof password !== "string" || password.length < 6)
    return "Le mot de passe doit contenir au moins 6 caractères.";
  // bcrypt ne lit que 72 octets : au-delà, la fin du mot de passe serait ignorée.
  if (Buffer.byteLength(password, "utf8") > 72)
    return "Le mot de passe est trop long (72 caractères maximum, une lettre accentuée compte pour deux).";
  if (telephone !== undefined && telephone !== "" &&
      (typeof telephone !== "string" || !PHONE_REGEX.test(telephone.trim())))
    return "Numéro de téléphone invalide.";
  if (role !== undefined && !ROLES.includes(role)) return "Type de compte invalide.";
  if (role === "agence" && !telephone)
    return "Le téléphone est obligatoire pour une agence (les clients doivent pouvoir la joindre).";
  return null;
}

export const signup = async (req, res) => {
  try {
    const error = validateSignupInput(req.body);
    if (error) return res.status(400).json({ message: error });

    const { nom, password, telephone, role = "client" } = req.body;
    if (role === "admin" && process.env.ALLOW_ADMIN_SIGNUP !== "true")
      return res.status(403).json({ message: "L'inscription admin est désactivée." });

    const email = req.body.email.trim().toLowerCase();
    if (await User.exists({ email }))
      return res.status(409).json({ message: "Cet e-mail est déjà utilisé." });

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      nom: nom.trim(),
      email,
      password: hash,
      role,
      telephone: telephone ? telephone.trim() : "",
    });
    await journaliser(req, "compte.inscription", `s'est inscrit (${role})`, { type: "user", id: user._id }, user);
    // Message de bienvenue : invite à compléter le profil (photo + CIN).
    await notifier(user._id, {
      type: "compte",
      titre: "Bienvenue sur RentCar",
      message:
        role === "client"
          ? "Complétez votre profil (photo et numéro de CIN) pour pouvoir réserver une voiture."
          : "Complétez votre profil (photo, CIN et registre de commerce) pour rassurer vos clients.",
      lien: "/profil",
    });
    res.status(201).json({ token: makeToken(user), user: publicUser(user) });
  } catch (err) {
    // Deux inscriptions simultanées : l'index unique sur email tranche (E11000).
    if (err.code === 11000) return res.status(409).json({ message: "Cet e-mail est déjà utilisé." });
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    // typeof bloque les injections du type { "email": { "$ne": null } }.
    if (typeof email !== "string" || typeof password !== "string" || !email || !password)
      return res.status(400).json({ message: "E-mail et mot de passe obligatoires." });

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
    const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !ok)
      return res.status(401).json({ message: "E-mail ou mot de passe incorrect." });
    // Vérifié après le mot de passe : sans lui, on n'apprend pas qu'un compte est suspendu.
    if (user.suspendu)
      return res.status(403).json({ message: "Ce compte est suspendu. Contactez l'administrateur de RentCar." });

    await journaliser(req, "compte.connexion", "s'est connecté", { type: "user", id: user._id }, user);
    res.json({ token: makeToken(user), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur." });
  }
};
