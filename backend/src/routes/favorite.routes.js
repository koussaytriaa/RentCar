import express from "express";
import { protect, requireRole } from "../middleware/auth.js";
import { getFavorites, getFavoriteIds, addFavorite, removeFavorite } from "../controllers/favorite.controller.js";

const router = express.Router();

router.use(protect, requireRole("client")); // les favoris sont réservés aux clients

router.get("/", getFavorites);
router.get("/ids", getFavoriteIds);
router.post("/", addFavorite);
router.delete("/:carId", removeFavorite);

export default router;
