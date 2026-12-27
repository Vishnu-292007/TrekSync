import express from "express";

import authMiddleware from "../middleware/auth.js";

import {
  fetchNotifications,
  fetchUnreadCount,
  updateNotificationReadStatus,
  updateAllReadStatus
} from "../controllers/notification.controller.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/api/v1/notifications", fetchNotifications);

router.get("/api/v1/notifications/unread-count", fetchUnreadCount);

router.patch(
  "/api/v1/notifications/:notificationId/read",
  updateNotificationReadStatus
);

router.patch(
  "/api/v1/notifications/read-all",
  updateAllReadStatus
);

export default router;