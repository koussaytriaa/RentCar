import express from "express";
import { protect, requireRole } from "../middleware/auth.js";
import { getClientDashboard, getAgencyDashboard, getAgencyRevenue } from "../controllers/dashboard.controller.js";

const router = express.Router();

router.use(protect);

router.get("/client", requireRole("client"), getClientDashboard);
router.get("/agence", requireRole("agence"), getAgencyDashboard);
router.get("/agence/revenus", requireRole("agence"), getAgencyRevenue);

export default router;
