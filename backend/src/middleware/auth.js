import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { isValidId } from "../utils/validate.js";

// 401 : pas de token, token invalide, ou compte supprimé depuis ("qui êtes-vous ?").
// Le rôle est relu en base : un token ne garde pas un droit retiré entre-temps.
export const protect = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token)
    return res.status(401).json({ message: "Non autorisé : token manquant." });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ message: "Token invalide ou expiré." });
  }

  try {
    const user = isValidId(payload.id) ? await User.findById(payload.id).select("role") : null;
    if (!user) return res.status(401).json({ message: "Compte introuvable : reconnectez-vous." });
    req.user = { id: user.id, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
};

// 403 : token valide mais mauvais rôle ("ce n'est pas pour vous").
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role))
      return res.status(403).json({ message: "Accès refusé pour votre type de compte." });
    next();
  };

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin")
    return res.status(403).json({ message: "Accès réservé aux administrateurs." });
  next();
};
