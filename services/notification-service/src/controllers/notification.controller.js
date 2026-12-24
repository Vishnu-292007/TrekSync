import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
} from "../services/notification.service.js";

export async function fetchNotifications(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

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

    const result = await getNotifications(req.userId, page, limit);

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