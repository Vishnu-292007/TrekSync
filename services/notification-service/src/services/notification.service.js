import mongoose from "mongoose";
import Notification from "../models/notification.model.js";

export async function getNotifications(userId, page = 1, limit = 10, filters = {}) {
  const skip = (page - 1) * limit;
  const query = { recipientId: userId };

  if (typeof filters.isRead === "boolean") query.isRead = filters.isRead;
  if (filters.type) query.type = filters.type;

  const [notifications, total] = await Promise.all([
    Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Notification.countDocuments(query)
  ]);

  return {
    notifications,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getUnreadCount(userId) {
  return Notification.countDocuments({
    recipientId: userId,
    isRead: false
  });
}

export async function markAsRead(userId, notificationId) {
  if (!mongoose.isObjectIdOrHexString(notificationId)) {
    const error = new Error("Invalid notification ID");
    error.statusCode = 400;
    throw error;
  }

  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipientId: userId,
      isRead: false
    },
    {
      $set: {
        isRead: true,
        readAt: new Date()
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (notification) return notification;

  const existingNotification = await Notification.findOne({
    _id: notificationId,
    recipientId: userId
  });

  if (!existingNotification) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    throw error;
  }

  return existingNotification;
}

export async function markAllAsRead(userId) {
  const result = await Notification.updateMany(
    {
      recipientId: userId,
      isRead: false
    },
    {
      $set: {
        isRead: true,
        readAt: new Date()
      }
    }
  );

  return {
    modifiedCount: result.modifiedCount
  };
}
