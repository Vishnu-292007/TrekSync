
import express from "express";

import authMiddleware from "../middleware/auth.js";

import {
  fetchNotifications,
  fetchUnreadCount,
  updateNotificationReadStatus,
  updateAllReadStatus,
  deleteNotificationController,
  clearReadNotificationsController,
  clearAllNotificationsController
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

router.delete(
  "/api/v1/notifications/read",
  clearReadNotificationsController
);

router.delete(
  "/api/v1/notifications",
  clearAllNotificationsController
);

router.delete(
  "/api/v1/notifications/:notificationId",
  deleteNotificationController
);

export default router;
