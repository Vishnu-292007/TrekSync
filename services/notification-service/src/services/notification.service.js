
import mongoose from "mongoose";
import Notification from "../models/notification.model.js";

export async function getNotifications(userId, page = 1, limit = 10, filters = {}) {
  const skip = (page - 1) * limit;

  const query = {
    recipientId: userId,
    isDeleted: { $ne: true }
  };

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
    isRead: false,
    isDeleted: { $ne: true }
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
      isRead: false,
      isDeleted: { $ne: true }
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
    recipientId: userId,
    isDeleted: { $ne: true }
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
      isRead: false,
      isDeleted: { $ne: true }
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

export async function deleteNotification(userId, notificationId) {
  if (!mongoose.isObjectIdOrHexString(notificationId)) {
    const error = new Error("Invalid notification ID");
    error.statusCode = 400;
    throw error;
  }

  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipientId: userId,
      isDeleted: { $ne: true }
    },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date()
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!notification) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    throw error;
  }

  return {
    notificationId: notification._id.toString()
  };
}

export async function clearReadNotifications(userId) {
  const result = await Notification.updateMany(
    {
      recipientId: userId,
      isRead: true,
      isDeleted: { $ne: true }
    },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date()
      }
    }
  );

  return {
    deletedCount: result.modifiedCount
  };
}

export async function clearAllNotifications(userId) {
  const result = await Notification.updateMany(
    {
      recipientId: userId,
      isDeleted: { $ne: true }
    },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date()
      }
    }
  );

  return {
    deletedCount: result.modifiedCount
  };
}
