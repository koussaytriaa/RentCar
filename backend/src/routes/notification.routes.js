import express from "express";
import { protect } from "../middleware/auth.js";
import {
  getNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
  deleteNotification,
} from "../controllers/notification.controller.js";

const router = express.Router();

router.use(protect); // tous les rôles, chacun ses notifications

router.get("/", getNotifications);
router.get("/count", getUnreadCount);
router.patch("/tout-lu", markAllRead); // avant "/:id/lu"
router.patch("/:id/lu", markRead);
router.delete("/:id", deleteNotification);

export default router;
