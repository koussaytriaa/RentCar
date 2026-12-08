import express from "express";
import { verifierRecu } from "../controllers/verification.controller.js";

const router = express.Router();

// Public : ouvert depuis le QR code d'un reçu, sans compte.
router.get("/verifier/:numero", verifierRecu);

export default router;
