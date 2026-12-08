import express from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import {
  getAdminCars,
  updateCarStatus,
  deleteCar,
  getStats,
  getUsers,
  setUserSuspension,
  deleteUser,
  getAdminBookings,
  getActivity,
} from "../controllers/admin.controller.js";
import { getClientHistoryAdmin } from "../controllers/history.controller.js";

const router = express.Router();

router.use(protect, adminOnly); // tout /api/admin est réservé aux administrateurs

router.get("/stats", getStats);

router.get("/cars", getAdminCars);
router.patch("/cars/:id/statut", updateCarStatus);
router.delete("/cars/:id", deleteCar);

router.get("/users", getUsers);
router.patch("/users/:id/suspension", setUserSuspension);
router.delete("/users/:id", deleteUser);
router.get("/users/:id/historique", getClientHistoryAdmin); // PDF

router.get("/bookings", getAdminBookings);
router.get("/activity", getActivity);

export default router;
