import express from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import { getAdminCars, updateCarStatus, getStats, getUsers } from "../controllers/admin.controller.js";

const router = express.Router();

router.use(protect, adminOnly); // tout /api/admin est réservé aux administrateurs

router.get("/cars", getAdminCars);
router.patch("/cars/:id/statut", updateCarStatus);
router.get("/stats", getStats);
router.get("/users", getUsers);

export default router;
