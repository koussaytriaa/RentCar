import express from "express";
import { protect, requireRole } from "../middleware/auth.js";
import {
  createBooking,
  getMyBookings,
  cancelBooking,
  getAgencyBookings,
  updateBookingStatus,
} from "../controllers/booking.controller.js";

const router = express.Router();

router.use(protect); // toutes les routes ci-dessous demandent un token

// Client
router.post("/", requireRole("client"), createBooking);
router.get("/mine", requireRole("client"), getMyBookings);
router.patch("/:id/annuler", requireRole("client"), cancelBooking);

// Agence
router.get("/agence", requireRole("agence"), getAgencyBookings);
router.patch("/:id/statut", requireRole("agence"), updateBookingStatus);

export default router;
