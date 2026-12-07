import express from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import {
  getAdminCars,
  updateCarStatus,
  deleteCar,
  getStats,
  getUsers,
  setUserSuspension,
} from "../controllers/admin.controller.js";

const router = express.Router();

router.use(protect, adminOnly); // tout /api/admin est réservé aux administrateurs

router.get("/cars", getAdminCars);
router.patch("/cars/:id/statut", updateCarStatus);
router.delete("/cars/:id", deleteCar);
router.get("/stats", getStats);
router.get("/users", getUsers);
router.patch("/users/:id/suspension", setUserSuspension);

export default router;
