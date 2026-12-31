import test from "node:test";
import assert from "node:assert/strict";
import Notification from "../src/models/notification.model.js";
import { handleNotificationEvent } from "../src/consumers/notification.processor.js";

import { consumeInvitation, reconcileInvitations } from "../src/consumers/invitation.js";

test("invalid invitation envelopes and mismatched recipients cannot reach persistence", async () => {
  const event = {
    eventId: "eb918230-bef0-4bad-964f-71205211badd", source: "group-service",
    version: 1, occurredAt: new Date().toISOString(),
    data: { recipientId: userId, actorId: "a".repeat(24), invitationId: "b".repeat(24),
      groupId: "c".repeat(24), groupName: "Hiking", status: "pending" },
  };
  for (const override of [{ version: 2 }, { source: "other" }, { occurredAt: "invalid" },
    { data: { ...event.data, actorId: userId } }, { data: { ...event.data, status: "accepted" } }]) {
    await assert.rejects(consumeInvitation({ ...event, ...override }, () => assert.fail()), { retryable: false });
  }
  await assert.rejects(consumeInvitation(event, async () => []), { retryable: false });
  await assert.rejects(consumeInvitation(event, async () => { throw new Error("offline"); }), /offline/);
});

test("unavailable invitation verification fails closed for pending feeds", async t => {
  t.mock.method(Notification, "distinct", async () => ["event"]);
  await assert.rejects(reconcileInvitations(userId, async () => { throw new Error("offline"); }),
    { statusCode: 503 });
});

const userId = "507f1f77bcf86cd799439011";
const validEvent = {
  eventId: "event-user-registered-1",
  eventType: "user.registered",
  source: "user-service",
  version: 1,
  data: { userId, name: "Test Traveler" },
};

test("registration event is persisted once as a recipient-scoped welcome notification", async (t) => {
  let filter;
  let update;
  let options;
  t.mock.method(Notification, "updateOne", async (...args) => {
    [filter, update, options] = args;
    return { upsertedCount: 1 };
  });

  await handleNotificationEvent(validEvent);

  assert.deepEqual(filter, {
    eventId: validEvent.eventId,
    recipientId: userId,
    type: "welcome",
  });
  assert.equal(update.$setOnInsert.recipientId, userId);
  assert.equal(update.$setOnInsert.title, "Welcome to TrekSync!");
  assert.equal(options.upsert, true);
})

test("duplicate registration delivery is acknowledged only when the notification exists", async (t) => {
  const duplicate = Object.assign(new Error("duplicate"), { code: 11000 });
  t.mock.method(Notification, "updateOne", async () => { throw duplicate; });
  t.mock.method(Notification, "exists", async (filter) => filter.eventId === validEvent.eventId);

  await assert.doesNotReject(handleNotificationEvent(validEvent));
})

test("unsupported event contracts are rejected without persistence", async (t) => {
  let persisted = false;
  t.mock.method(Notification, "updateOne", async () => { persisted = true; });
  const event = { ...validEvent, eventType: "group.invitation.created" };

  await assert.rejects(handleNotificationEvent(event), (error) => error.retryable === false);
  assert.equal(persisted, false);
})

test("invalid recipient payload is rejected without persistence", async (t) => {
  let persisted = false;
  t.mock.method(Notification, "updateOne", async () => { persisted = true; });
  const event = { ...validEvent, data: { ...validEvent.data, userId: "not-an-object-id" } };

  await assert.rejects(
    handleNotificationEvent(event),
    (error) => error.retryable === false
  );
  assert.equal(persisted, false);
})

test("database persistence failures remain retryable by the shared consumer", async (t) => {
  const databaseError = new Error("temporary database failure");
  t.mock.method(Notification, "updateOne", async () => { throw databaseError; });

  await assert.rejects(handleNotificationEvent(validEvent), (error) => error === databaseError);
  assert.notEqual(databaseError.retryable, false);
})
