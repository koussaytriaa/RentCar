import express from "express";
import { getClientHistoryAgency } from "../controllers/history.controller.js";
import { protect, requireRole } from "../middleware/auth.js";
import {
  createBooking,
  getMyBookings,
  cancelBooking,
  getBooking,
  getReceipt,
  getAgencyBookings,
  getAgencyCalendar,
  updateBookingStatus,
  exportBookings,
  requestClientCorrection,
  validateClientCorrection,
  rejectClientCorrection,
} from "../controllers/booking.controller.js";

const router = express.Router();

router.use(protect); // toutes les routes ci-dessous demandent un token

// Les chemins fixes ("/mine", "/agence", "/export") sont déclarés avant "/:id".

// Client
router.post("/", requireRole("client"), createBooking);
router.get("/mine", requireRole("client"), getMyBookings);
router.patch("/:id/annuler", requireRole("client"), cancelBooking);

// Agence
router.get("/agence", requireRole("agence"), getAgencyBookings);
router.get("/agence/calendrier", requireRole("agence"), getAgencyCalendar);
router.patch("/:id/statut", requireRole("agence"), updateBookingStatus);
router.post("/:id/correction", requireRole("agence"), requestClientCorrection);
router.post("/:id/correction/valider", requireRole("agence"), validateClientCorrection);
router.post("/:id/correction/redemander", requireRole("agence"), rejectClientCorrection);
router.get("/:id/historique-client", requireRole("agence"), getClientHistoryAgency); // PDF

// Agence (ses réservations) ou admin (toutes) : export CSV / PDF.
router.get("/export", requireRole("agence", "admin"), exportBookings);

// Client, agence ou admin : le contrôleur vérifie que la réservation les concerne.
router.get("/:id", getBooking);
router.get("/:id/receipt", getReceipt);

export default router;
