import express from "express";
import { protect, requireRole } from "../middleware/auth.js";
import { uploadCarPhotos } from "../controllers/upload.controller.js";

const router = express.Router();

// L'authentification passe AVANT la lecture des fichiers : un visiteur n'envoie rien.
router.post("/cars", protect, requireRole("agence"), uploadCarPhotos);

export default router;
