import express from "express";
import { protect, requireRole, adminOnly } from "../middleware/auth.js";
import {
  getCarReviews,
  createReview,
  getMyReviews,
  deleteReview,
  getReviews,
  getAgencyReviews,
} from "../controllers/review.controller.js";

const router = express.Router();

// Public : avis d'une voiture du catalogue.
router.get("/car/:carId", getCarReviews);

// Client
router.post("/", protect, requireRole("client"), createReview);
router.get("/mine", protect, requireRole("client"), getMyReviews);

// Agence : avis reçus sur ses voitures
router.get("/agence", protect, requireRole("agence"), getAgencyReviews);

// Admin
router.get("/", protect, adminOnly, getReviews);

// L'auteur (client) ou un admin ; le contrôleur filtre par client pour un non-admin.
router.delete("/:id", protect, requireRole("client", "admin"), deleteReview);

export default router;
