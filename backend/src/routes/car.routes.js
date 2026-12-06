import express from "express";
import { protect, requireRole } from "../middleware/auth.js";
import {
  getCars,
  getCarOptions,
  getCar,
  getMyCars,
  createCar,
  updateCar,
  deleteCar,
} from "../controllers/car.controller.js";

const router = express.Router();
const agence = [protect, requireRole("agence")];

// Public. "/options" et "/mine" sont déclarées avant "/:id" pour ne pas être prises pour un id.
router.get("/", getCars);
router.get("/options", getCarOptions);
router.get("/mine", ...agence, getMyCars);
router.get("/:id", getCar);

// Agence
router.post("/", ...agence, createCar);
router.put("/:id", ...agence, updateCar);
router.delete("/:id", ...agence, deleteCar);

export default router;
