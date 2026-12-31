import assert from "node:assert/strict";
import { mock, test } from "node:test";
import mongoose from "mongoose";

import authMiddleware from "../src/middleware/auth.js";
import Notification from "../src/models/notification.model.js";
import {
  fetchNotifications,
  fetchUnreadCount
} from "../src/controllers/notification.controller.js";
import {
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead
} from "../src/services/notification.service.js";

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
  authMiddleware({ headers: {} }, {}, (error) => { receivedError = error; });

  assert.equal(receivedError?.statusCode, 401);
  assert.equal(receivedError?.publicCode, "AUTH_HEADER_MISSING");
});

test("authentication rejects an invalid bearer token", () => {
  let receivedError;
  authMiddleware(
    { headers: { authorization: "Bearer not-a-valid-jwt" } },
    {},
    (error) => { receivedError = error; }
  );

  assert.equal(receivedError?.statusCode, 401);
  assert.equal(receivedError?.publicCode, "INVALID_TOKEN");
});

test("notification list applies pagination and filters within the recipient scope", async (t) => {
  let findFilter;
  let countFilter;
  let sortValue;
  let skipValue;
  let limitValue;
  const expectedRows = [{ _id: notificationId, recipientId: userId, isRead: false }];
  const query = {
    sort(value) { sortValue = value; return this; },
    skip(value) { skipValue = value; return this; },
    limit(value) { limitValue = value; return this; },
    lean() { return Promise.resolve(expectedRows); }
  };

  t.mock.method(Notification, "find", (filter) => { findFilter = filter; return query; });
  t.mock.method(Notification, "countDocuments", async (filter) => { countFilter = filter; return 7; });

  const result = await getNotifications(userId, 2, 5, {
    isRead: false,
    type: "group_activity"
  });

  assert.deepEqual(findFilter, {
    recipientId: userId,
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
  await fetchNotifications({ query: { page: "0" }, userId }, invalidPageResponse, assert.fail);
  assert.equal(invalidPageResponse.statusCode, 400);

  const invalidTypeResponse = responseRecorder();
  await fetchNotifications({ query: { type: "unpublished_event" }, userId }, invalidTypeResponse, assert.fail);
  assert.equal(invalidTypeResponse.statusCode, 400);
});

test("unread count is scoped to the authenticated recipient", async (t) => {
  let countFilter;
  t.mock.method(Notification, "countDocuments", async (filter) => {
    countFilter = filter;
    return 4;
  });

  assert.equal(await getUnreadCount(userId), 4);
  assert.deepEqual(countFilter, { recipientId: userId, isRead: false });
});

test("mark-as-read is idempotent and only updates a notification owned by the caller", async (t) => {
  let updateFilter;
  let updatePayload;
  let existingFilter;
  const alreadyRead = { _id: notificationId, recipientId: userId, isRead: true };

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

  assert.deepEqual(updateFilter, { _id: notificationId, recipientId: userId, isRead: false });
  assert.equal(updatePayload.$set.isRead, true);
  assert.ok(updatePayload.$set.readAt instanceof Date);
  assert.deepEqual(existingFilter, { _id: notificationId, recipientId: userId });
  assert.equal(result, alreadyRead);
});

test("mark-as-read does not reveal notifications owned by another user", async (t) => {
  t.mock.method(Notification, "findOneAndUpdate", async () => null);
  let lookupFilter;
  t.mock.method(Notification, "findOne", async (filter) => {
    lookupFilter = filter;
    return null;
  });

  await assert.rejects(markAsRead(otherUserId, notificationId), (error) => error.statusCode === 404);
  assert.deepEqual(lookupFilter, { _id: notificationId, recipientId: otherUserId });
});

test("mark-all-as-read updates only unread notifications for the caller", async (t) => {
  let updateFilter;
  let updatePayload;
  t.mock.method(Notification, "updateMany", async (filter, update) => {
    updateFilter = filter;
    updatePayload = update;
    return { modifiedCount: 3 };
  });

  const result = await markAllAsRead(userId);

  assert.deepEqual(updateFilter, { recipientId: userId, isRead: false });
  assert.equal(updatePayload.$set.isRead, true);
  assert.ok(updatePayload.$set.readAt instanceof Date);
  assert.deepEqual(result, { modifiedCount: 3 });
});

test("database failures are passed to the API error handler", async (t) => {
  const databaseError = new Error("database unavailable");
  t.mock.method(Notification, "distinct", async () => []);
  t.mock.method(Notification, "countDocuments", async () => { throw databaseError; });
  let forwardedError;

  await fetchUnreadCount({ userId }, responseRecorder(), (error) => { forwardedError = error; });

  assert.equal(forwardedError, databaseError);
});
