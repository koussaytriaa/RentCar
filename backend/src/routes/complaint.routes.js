import express from "express";
import { protect, requireRole, adminOnly } from "../middleware/auth.js";
import {
  createComplaint,
  getMyComplaints,
  getComplaints,
  updateComplaint,
} from "../controllers/complaint.controller.js";

const router = express.Router();

router.use(protect);

// Client
router.post("/", requireRole("client"), createComplaint);
router.get("/mine", requireRole("client"), getMyComplaints);

// Admin
router.get("/", adminOnly, getComplaints);
router.patch("/:id", adminOnly, updateComplaint);

export default router;
