import express from "express";
import rateLimit from "express-rate-limit";
import { protect, adminOnly } from "../middleware/auth.js";
import {
  getMe,
  updateMe,
  updatePassword,
  uploadAvatar,
  deleteAvatar,
  uploadPiece,
  getPiece,
  verifyUser,
  requestCorrection,
  markCorrectionDone,
  validateCorrection,
  rejectCorrection,
} from "../controllers/user.controller.js";

const router = express.Router();

// 30 envois d'image (avatar ou pièce) par IP toutes les 15 minutes.
const envoiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Trop d'envois d'images. Réessayez dans quelques minutes." },
});

// 10 changements de mot de passe par IP toutes les 15 minutes (devinette du mot de passe actuel).
const motDePasseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Trop de tentatives. Réessayez dans quelques minutes." },
});

router.use(protect); // tout /api/users demande un token

// Mon profil (tous les rôles). "/me..." est déclaré avant "/:id".
router.get("/me", getMe);
router.put("/me", updateMe);
router.put("/me/password", motDePasseLimiter, updatePassword);
router.post("/me/photo", envoiLimiter, uploadAvatar);
router.delete("/me/photo", deleteAvatar);
router.post("/me/piece", envoiLimiter, uploadPiece);
router.post("/me/correction-faite", markCorrectionDone);

// Pièce d'identité : le titulaire ou un admin (vérifié dans le contrôleur).
router.get("/:id/piece", getPiece);

// Admin : badge « vérifié ».
router.put("/:id/verify", adminOnly, verifyUser);
router.post("/:id/correction", adminOnly, requestCorrection);
router.post("/:id/correction/valider", adminOnly, validateCorrection);
router.post("/:id/correction/redemander", adminOnly, rejectCorrection);

export default router;
