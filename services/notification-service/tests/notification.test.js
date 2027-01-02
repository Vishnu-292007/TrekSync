
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import mongoose from "mongoose";

import authMiddleware from "../src/middleware/auth.js";
import Notification from "../src/models/notification.model.js";

import {
  fetchNotifications,
  fetchUnreadCount,
  deleteNotificationController,
  clearReadNotificationsController,
  clearAllNotificationsController
} from "../src/controllers/notification.controller.js";

import {
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead,
  deleteNotification,
  clearReadNotifications,
  clearAllNotifications
} from "../src/services/notification.service.js";
import { handleEvent } from "../src/consumers/notification.consumer.js";
const userId = new mongoose.Types.ObjectId().toString();
const otherUserId = new mongoose.Types.ObjectId().toString();
const notificationId = new mongoose.Types.ObjectId().toString();

function responseRecorder() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("authentication rejects a missing bearer token", () => {
  let receivedError;

  authMiddleware(
    { headers: {} },
    {},
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedError?.statusCode, 401);
  assert.equal(receivedError?.publicCode, "AUTH_HEADER_MISSING");
});

test("authentication rejects an invalid bearer token", () => {
  let receivedError;

  authMiddleware(
    { headers: { authorization: "Bearer not-a-valid-jwt" } },
    {},
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedError?.statusCode, 401);
  assert.equal(receivedError?.publicCode, "INVALID_TOKEN");
});

test("notification list applies pagination and filters within recipient scope", async (t) => {
  let findFilter;
  let countFilter;
  let sortValue;
  let skipValue;
  let limitValue;

  const expectedRows = [
    {
      _id: notificationId,
      recipientId: userId,
      isRead: false
    }
  ];

  const query = {
    sort(value) {
      sortValue = value;
      return this;
    },
    skip(value) {
      skipValue = value;
      return this;
    },
    limit(value) {
      limitValue = value;
      return this;
    },
    lean() {
      return Promise.resolve(expectedRows);
    }
  };

  t.mock.method(Notification, "find", (filter) => {
    findFilter = filter;
    return query;
  });

  t.mock.method(Notification, "countDocuments", async (filter) => {
    countFilter = filter;
    return 7;
  });

  const result = await getNotifications(userId, 2, 5, {
    isRead: false,
    type: "group_activity"
  });

  assert.deepEqual(findFilter, {
    recipientId: userId,
    isDeleted: { $ne: true },
    isRead: false,
    type: "group_activity"
  });

  assert.deepEqual(countFilter, findFilter);
  assert.deepEqual(sortValue, { createdAt: -1 });
  assert.equal(skipValue, 5);
  assert.equal(limitValue, 5);
  assert.equal(result.pagination.total, 7);
  assert.equal(result.pagination.totalPages, 2);
  assert.deepEqual(result.notifications, expectedRows);
});

test("list controller rejects invalid pagination and unsupported categories", async () => {
  const invalidPageResponse = responseRecorder();

  await fetchNotifications(
    { query: { page: "0" }, userId },
    invalidPageResponse,
    assert.fail
  );

  assert.equal(invalidPageResponse.statusCode, 400);

  const invalidTypeResponse = responseRecorder();

  await fetchNotifications(
    { query: { type: "unpublished_event" }, userId },
    invalidTypeResponse,
    assert.fail
  );

  assert.equal(invalidTypeResponse.statusCode, 400);
});

test("unread count excludes deleted notifications and is recipient scoped", async (t) => {
  let countFilter;

  t.mock.method(Notification, "countDocuments", async (filter) => {
    countFilter = filter;
    return 4;
  });

  assert.equal(await getUnreadCount(userId), 4);

  assert.deepEqual(countFilter, {
    recipientId: userId,
    isRead: false,
    isDeleted: { $ne: true }
  });
});

test("mark-as-read is idempotent and only updates an active notification owned by caller", async (t) => {
  let updateFilter;
  let updatePayload;
  let existingFilter;

  const alreadyRead = {
    _id: notificationId,
    recipientId: userId,
    isRead: true
  };

  t.mock.method(Notification, "findOneAndUpdate", async (filter, update) => {
    updateFilter = filter;
    updatePayload = update;
    return null;
  });

  t.mock.method(Notification, "findOne", async (filter) => {
    existingFilter = filter;
    return alreadyRead;
  });

  const result = await markAsRead(userId, notificationId);

  assert.deepEqual(updateFilter, {
    _id: notificationId,
    recipientId: userId,
    isRead: false,
    isDeleted: { $ne: true }
  });

  assert.equal(updatePayload.$set.isRead, true);
  assert.ok(updatePayload.$set.readAt instanceof Date);

  assert.deepEqual(existingFilter, {
    _id: notificationId,
    recipientId: userId,
    isDeleted: { $ne: true }
  });

  assert.equal(result, alreadyRead);
});

test("mark-as-read does not reveal notifications owned by another user", async (t) => {
  t.mock.method(Notification, "findOneAndUpdate", async () => null);

  let lookupFilter;

  t.mock.method(Notification, "findOne", async (filter) => {
    lookupFilter = filter;
    return null;
  });

  await assert.rejects(
    markAsRead(otherUserId, notificationId),
    (error) => error.statusCode === 404
  );

  assert.deepEqual(lookupFilter, {
    _id: notificationId,
    recipientId: otherUserId,
    isDeleted: { $ne: true }
  });
});

test("mark-all-as-read updates only active unread notifications", async (t) => {
  let updateFilter;
  let updatePayload;

  t.mock.method(Notification, "updateMany", async (filter, update) => {
    updateFilter = filter;
    updatePayload = update;
    return { modifiedCount: 3 };
  });

  const result = await markAllAsRead(userId);

  assert.deepEqual(updateFilter, {
    recipientId: userId,
    isRead: false,
    isDeleted: { $ne: true }
  });

  assert.equal(updatePayload.$set.isRead, true);
  assert.ok(updatePayload.$set.readAt instanceof Date);
  assert.deepEqual(result, { modifiedCount: 3 });
});

test("individual deletion soft deletes only the caller's notification", async (t) => {
  let updateFilter;
  let updatePayload;

  t.mock.method(Notification, "findOneAndUpdate", async (filter, update) => {
    updateFilter = filter;
    updatePayload = update;

    return {
      _id: notificationId,
      recipientId: userId,
      isDeleted: true
    };
  });

  const result = await deleteNotification(userId, notificationId);

  assert.deepEqual(updateFilter, {
    _id: notificationId,
    recipientId: userId,
    isDeleted: { $ne: true }
  });

  assert.equal(updatePayload.$set.isDeleted, true);
  assert.ok(updatePayload.$set.deletedAt instanceof Date);

  assert.deepEqual(result, {
    notificationId
  });
});

test("individual deletion rejects an invalid notification ID", async () => {
  await assert.rejects(
    deleteNotification(userId, "invalid-id"),
    (error) => error.statusCode === 400
  );
});

test("individual deletion returns 404 for missing, deleted or another user's notification", async (t) => {
  let updateFilter;

  t.mock.method(Notification, "findOneAndUpdate", async (filter) => {
    updateFilter = filter;
    return null;
  });

  await assert.rejects(
    deleteNotification(otherUserId, notificationId),
    (error) => error.statusCode === 404
  );

  assert.deepEqual(updateFilter, {
    _id: notificationId,
    recipientId: otherUserId,
    isDeleted: { $ne: true }
  });
});

test("clear-read soft deletes only active read notifications belonging to caller", async (t) => {
  let updateFilter;
  let updatePayload;

  t.mock.method(Notification, "updateMany", async (filter, update) => {
    updateFilter = filter;
    updatePayload = update;
    return { modifiedCount: 5 };
  });

  const result = await clearReadNotifications(userId);

  assert.deepEqual(updateFilter, {
    recipientId: userId,
    isRead: true,
    isDeleted: { $ne: true }
  });

  assert.equal(updatePayload.$set.isDeleted, true);
  assert.ok(updatePayload.$set.deletedAt instanceof Date);

  assert.deepEqual(result, {
    deletedCount: 5
  });
});

test("clear-all soft deletes only active notifications belonging to caller", async (t) => {
  let updateFilter;
  let updatePayload;

  t.mock.method(Notification, "updateMany", async (filter, update) => {
    updateFilter = filter;
    updatePayload = update;
    return { modifiedCount: 8 };
  });

  const result = await clearAllNotifications(userId);

  assert.deepEqual(updateFilter, {
    recipientId: userId,
    isDeleted: { $ne: true }
  });

  assert.equal(updatePayload.$set.isDeleted, true);
  assert.ok(updatePayload.$set.deletedAt instanceof Date);

  assert.deepEqual(result, {
    deletedCount: 8
  });
});

test("clear-all returns zero when there are no active notifications", async (t) => {
  t.mock.method(Notification, "updateMany", async () => ({
    modifiedCount: 0
  }));

  const result = await clearAllNotifications(userId);

  assert.deepEqual(result, {
    deletedCount: 0
  });
});

test("delete controller returns the agreed individual deletion response", async (t) => {
  t.mock.method(Notification, "findOneAndUpdate", async () => ({
    _id: notificationId,
    recipientId: userId
  }));

  const response = responseRecorder();

  await deleteNotificationController(
    {
      userId,
      params: { notificationId }
    },
    response,
    assert.fail
  );

  assert.equal(response.statusCode, 200);

  assert.deepEqual(response.body, {
    success: true,
    message: "Notification deleted successfully",
    data: {
      notificationId
    }
  });
});

test("clear-read controller returns the agreed bulk deletion response", async (t) => {
  t.mock.method(Notification, "updateMany", async () => ({
    modifiedCount: 5
  }));

  const response = responseRecorder();

  await clearReadNotificationsController(
    { userId },
    response,
    assert.fail
  );

  assert.equal(response.statusCode, 200);

  assert.deepEqual(response.body, {
    success: true,
    message: "Notifications cleared successfully",
    data: {
      deletedCount: 5
    }
  });
});

test("clear-all controller returns the agreed bulk deletion response", async (t) => {
  t.mock.method(Notification, "updateMany", async () => ({
    modifiedCount: 0
  }));

  const response = responseRecorder();

  await clearAllNotificationsController(
    { userId },
    response,
    assert.fail
  );

  assert.equal(response.statusCode, 200);

  assert.deepEqual(response.body, {
    success: true,
    message: "Notifications cleared successfully",
    data: {
      deletedCount: 0
    }
  });
});

test("database failures are passed to the API error handler", async (t) => {
  const databaseError = new Error("database unavailable");

  t.mock.method(Notification, "countDocuments", async () => {
    throw databaseError;
  });

  let forwardedError;

  await fetchUnreadCount(
    { userId },
    responseRecorder(),
    (error) => {
      forwardedError = error;
    }
  );

  assert.equal(forwardedError, databaseError);
});
test("delayed registration event does not restore a soft-deleted notification", async (t) => {
  let capturedFilter;
  let capturedUpdate;
  let capturedOptions;

  t.mock.method(Notification, "updateOne", async (filter, update, options) => {
    capturedFilter = filter;
    capturedUpdate = update;
    capturedOptions = options;

    return {
      acknowledged: true,
      matchedCount: 1,
      modifiedCount: 0,
      upsertedCount: 0
    };
  });

  const event = {
    eventId: "registration-event-test-001",
    eventType: "user.registered",
    source: "user-service",
    version: 1,
    data: {
      userId,
      name: "Test User"
    }
  };

  await handleEvent(event);

  assert.deepEqual(capturedFilter, {
    eventId: event.eventId,
    recipientId: userId,
    type: "welcome"
  });

  assert.ok(capturedUpdate.$setOnInsert);
  assert.equal(capturedUpdate.$set, undefined);
  assert.equal(capturedUpdate.$unset, undefined);
  assert.equal(capturedUpdate.$setOnInsert.isDeleted, undefined);
  assert.equal(capturedUpdate.$setOnInsert.deletedAt, undefined);

  assert.equal(capturedOptions.upsert, true);
});