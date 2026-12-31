import { reconcileInvitations } from "../consumers/invitation.js";
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
} from "../services/notification.service.js";
import { notificationTypes } from "../models/notification.model.js";

export async function fetchNotifications(req, res, next) {
  try {
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters"
      });
    }

    const filters = {};
    if (req.query.isRead !== undefined) {
      if (req.query.isRead !== "true" && req.query.isRead !== "false") {
        return res.status(400).json({
          success: false,
          message: "isRead must be true or false"
        });
      }
      filters.isRead = req.query.isRead === "true";
    }

    if (req.query.type !== undefined) {
      if (!notificationTypes.includes(req.query.type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid notification type"
        });
      }
      filters.type = req.query.type;
    }

    if (!filters.type || filters.type === "group_invitation") await reconcileInvitations(req.userId);
    const result = await getNotifications(req.userId, page, limit, filters);

    return res.status(200).json({
      success: true,
      message: "Notifications retrieved successfully",
      data: result
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchUnreadCount(req, res, next) {
  try {
    await reconcileInvitations(req.userId);
    const count = await getUnreadCount(req.userId);

    return res.status(200).json({
      success: true,
      message: "Unread notification count retrieved successfully",
      data: { unreadCount: count }
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateNotificationReadStatus(req, res, next) {
  try {
    const notification = await markAsRead(
      req.userId,
      req.params.notificationId
    );

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: notification
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateAllReadStatus(req, res, next) {
  try {
    const result = await markAllAsRead(req.userId);

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      data: result
    });
  } catch (error) {
    return next(error);
  }
}
