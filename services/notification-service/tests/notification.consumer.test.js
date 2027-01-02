import test from "node:test";
import assert from "node:assert/strict";
import Notification from "../src/models/notification.model.js";
import { handleNotificationEvent } from "../src/consumers/notification.processor.js";

const userId = "507f1f77bcf86cd799439011";

const validEvent = {
  eventId: "event-user-registered-1",
  eventType: "user.registered",
  source: "user-service",
  version: 1,
  data: { userId, name: "Test Traveler" }
};

const invitationEvent = {
  eventId: "event-group-invitation-1",
  eventType: "group.invitation.created",
  source: "group-service",
  version: 1,
  data: {
    recipientId: userId,
    actorId: "507f1f77bcf86cd799439012",
    groupId: "507f1f77bcf86cd799439013",
    invitationId: "507f1f77bcf86cd799439014",
    groupName: "TrekSync Travelers",
    status: "pending"
  }
};

const responseEvent = {
  eventId: "event-group-invitation-response-1",
  eventType: "group.invitation.responded",
  source: "group-service",
  version: 1,
  data: {
    recipientId: userId,
    actorId: userId,
    groupId: invitationEvent.data.groupId,
    invitationId: invitationEvent.data.invitationId,
    status: "accepted"
  }
};

const invitationFilter = {
  recipientId: userId,
  type: "group_invitation",
  "data.invitationId": invitationEvent.data.invitationId
};

test("registration creates a recipient-scoped welcome notification", async (t) => {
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
    type: "welcome"
  });

  assert.equal(update.$setOnInsert.recipientId, userId);
  assert.equal(update.$setOnInsert.title, "Welcome to TrekSync!");
  assert.equal(options.upsert, true);
});

test("duplicate registration is acknowledged only when notification exists", async (t) => {
  const duplicate = Object.assign(new Error("duplicate"), {
    code: 11000
  });

  let exists = true;

  t.mock.method(Notification, "updateOne", async () => {
    throw duplicate;
  });

  t.mock.method(Notification, "exists", async (filter) =>
    exists && filter.eventId === validEvent.eventId
  );

  await assert.doesNotReject(handleNotificationEvent(validEvent));

  exists = false;

  await assert.rejects(
    handleNotificationEvent(validEvent),
    (error) => error === duplicate
  );
});

test("unsupported event contracts are rejected without persistence", async (t) => {
  let persisted = false;

  t.mock.method(Notification, "updateOne", async () => {
    persisted = true;
  });

  await assert.rejects(
    handleNotificationEvent({
      ...validEvent,
      eventType: "unsupported.event"
    }),
    (error) => error.retryable === false
  );

  assert.equal(persisted, false);
});

test("invalid registration recipient is rejected", async (t) => {
  let persisted = false;

  t.mock.method(Notification, "updateOne", async () => {
    persisted = true;
  });

  await assert.rejects(
    handleNotificationEvent({
      ...validEvent,
      data: {
        ...validEvent.data,
        userId: "not-an-object-id"
      }
    }),
    (error) => error.retryable === false
  );

  assert.equal(persisted, false);
});

test("registration database failures remain retryable", async (t) => {
  const databaseError = new Error("temporary database failure");

  t.mock.method(Notification, "updateOne", async () => {
    throw databaseError;
  });

  await assert.rejects(
    handleNotificationEvent(validEvent),
    (error) => error === databaseError
  );

  assert.notEqual(databaseError.retryable, false);
});

test("group invitation creates a recipient-scoped actionable notification", async (t) => {
  let filter;
  let update;
  let options;

  t.mock.method(Notification, "updateOne", async (...args) => {
    [filter, update, options] = args;
    return { upsertedCount: 1 };
  });

  await handleNotificationEvent(invitationEvent);

  assert.deepEqual(filter, invitationFilter);

  assert.equal(
    update.$setOnInsert.eventId,
    invitationEvent.eventId
  );

  assert.equal(
    update.$setOnInsert.title,
    "New group invitation"
  );

  assert.equal(
    update.$setOnInsert.message,
    "You have been invited to join TrekSync Travelers."
  );

  assert.equal(update.$setOnInsert["data.status"], "pending");

  assert.deepEqual(update.$set, {
    "data.actorId": invitationEvent.data.actorId,
    "data.groupId": invitationEvent.data.groupId,
    "data.invitationId": invitationEvent.data.invitationId,
    "data.groupName": invitationEvent.data.groupName
  });

  assert.equal(update.$setOnInsert.isRead, false);
  assert.equal(update.$setOnInsert.readAt, null);
  assert.equal(options.upsert, true);
  assert.equal(options.runValidators, true);
});

test("duplicate invitation delivery uses the same invitation identity", async (t) => {
  const filters = [];

  t.mock.method(Notification, "updateOne", async (filter, update) => {
    filters.push(filter);

    assert.equal(update.$set["data.status"], undefined);
    assert.equal(update.$setOnInsert["data.status"], "pending");

    return { matchedCount: 1 };
  });

  await handleNotificationEvent(invitationEvent);

  await handleNotificationEvent({
    ...invitationEvent,
    eventId: "another-creation-event-id"
  });

  assert.equal(filters.length, 2);
  assert.deepEqual(filters[0], filters[1]);
  assert.deepEqual(filters[0], invitationFilter);
});

test("duplicate invitation key retries against the matching notification", async (t) => {
  const duplicate = Object.assign(new Error("duplicate"), {
    code: 11000
  });

  let matchedCount = 1;

  t.mock.method(
    Notification,
    "updateOne",
    async (filter, update, options) => {
      assert.deepEqual(filter, invitationFilter);

      if (options.upsert) {
        throw duplicate;
      }

      assert.equal(update.$setOnInsert, undefined);
      assert.equal(update.$set["data.status"], undefined);

      return { matchedCount };
    }
  );

  await assert.doesNotReject(handleNotificationEvent(invitationEvent));

  matchedCount = 0;

  await assert.rejects(
    handleNotificationEvent(invitationEvent),
    (error) => error === duplicate
  );
});

test("invalid invitation creation contracts are rejected", async (t) => {
  let persisted = false;

  t.mock.method(Notification, "updateOne", async () => {
    persisted = true;
  });

  const invalidEvents = [
    { ...invitationEvent, source: "user-service" },
    { ...invitationEvent, version: 2 },
    { ...invitationEvent, eventId: "" },
    { ...invitationEvent, data: null },
    { ...invitationEvent, data: [] }
  ];

  for (const field of [
    "recipientId",
    "actorId",
    "groupId",
    "invitationId"
  ]) {
    invalidEvents.push({
      ...invitationEvent,
      data: {
        ...invitationEvent.data,
        [field]: "invalid-id"
      }
    });
  }

  for (const payload of [
    { groupName: "" },
    { groupName: "x".repeat(101) },
    { status: "accepted" },
    { status: "rejected" }
  ]) {
    invalidEvents.push({
      ...invitationEvent,
      data: {
        ...invitationEvent.data,
        ...payload
      }
    });
  }

  for (const event of invalidEvents) {
    await assert.rejects(
      handleNotificationEvent(event),
      (error) => error.retryable === false
    );
  }

  assert.equal(persisted, false);
});

test("invitation display text is sanitized and unrelated metadata excluded", async (t) => {
  let update;

  t.mock.method(Notification, "updateOne", async (filter, value) => {
    update = value;
    return { upsertedCount: 1 };
  });

  await handleNotificationEvent({
    ...invitationEvent,
    data: {
      ...invitationEvent.data,
      groupName: "Travel\u202e Group",
      unrelatedField: "not needed"
    }
  });

  assert.equal(update.$set["data.groupName"], "Travel  Group");
  assert.equal(update.$set["data.unrelatedField"], undefined);
});

test("invitation database failures remain retryable", async (t) => {
  const databaseError = new Error("temporary database failure");

  t.mock.method(Notification, "updateOne", async () => {
    throw databaseError;
  });

  await assert.rejects(
    handleNotificationEvent(invitationEvent),
    (error) => error === databaseError
  );

  assert.notEqual(databaseError.retryable, false);
});

test("accepted invitation updates the existing notification", async (t) => {
  let filter;
  let update;
  let options;

  t.mock.method(Notification, "updateOne", async (...args) => {
    [filter, update, options] = args;
    return { matchedCount: 1 };
  });

  await handleNotificationEvent(responseEvent);

  assert.deepEqual(filter, invitationFilter);
  assert.equal(update.$set["data.status"], "accepted");
  assert.equal(update.$set.title, "Group invitation accepted");
  assert.equal(update.$set.message, "You accepted this group invitation.");
  assert.equal(options.upsert, true);
});

test("rejected invitation updates the existing notification", async (t) => {
  let update;

  t.mock.method(Notification, "updateOne", async (filter, value) => {
    assert.deepEqual(filter, invitationFilter);
    update = value;
    return { matchedCount: 1 };
  });

  await handleNotificationEvent({
    ...responseEvent,
    data: {
      ...responseEvent.data,
      status: "rejected"
    }
  });

  assert.equal(update.$set["data.status"], "rejected");
  assert.equal(update.$set.title, "Group invitation declined");
  assert.equal(update.$set.message, "You declined this group invitation.");
});

test("duplicate response events target the same notification", async (t) => {
  const filters = [];
  const updates = [];

  t.mock.method(Notification, "updateOne", async (filter, update) => {
    filters.push(filter);
    updates.push(update.$set);
    return { matchedCount: 1 };
  });

  await handleNotificationEvent(responseEvent);
  await handleNotificationEvent(responseEvent);

  assert.equal(filters.length, 2);
  assert.deepEqual(filters[0], filters[1]);
  assert.deepEqual(updates[0], updates[1]);
});

test("late creation event does not reset accepted invitation status", async (t) => {
  let record;

  t.mock.method(Notification, "updateOne", async (filter, update) => {
    assert.deepEqual(filter, invitationFilter);

    if (!record) {
      record = {
        ...update.$setOnInsert,
        ...update.$set
      };

      return { upsertedCount: 1 };
    }

    Object.assign(record, update.$set);

    return { matchedCount: 1 };
  });

  await handleNotificationEvent(responseEvent);
  await handleNotificationEvent(invitationEvent);

  assert.equal(record["data.status"], "accepted");
  assert.equal(record.title, "Group invitation accepted");
  assert.equal(record["data.groupName"], invitationEvent.data.groupName);
  assert.equal(record.isRead, true);
});

test("late creation event does not reset rejected invitation status", async (t) => {
  let record;

  t.mock.method(Notification, "updateOne", async (filter, update) => {
    assert.deepEqual(filter, invitationFilter);

    if (!record) {
      record = {
        ...update.$setOnInsert,
        ...update.$set
      };

      return { upsertedCount: 1 };
    }

    Object.assign(record, update.$set);

    return { matchedCount: 1 };
  });

  await handleNotificationEvent({
    ...responseEvent,
    data: {
      ...responseEvent.data,
      status: "rejected"
    }
  });

  await handleNotificationEvent(invitationEvent);

  assert.equal(record["data.status"], "rejected");
  assert.equal(record.title, "Group invitation declined");
});

test("invalid invitation response contracts are rejected", async (t) => {
  let persisted = false;

  t.mock.method(Notification, "updateOne", async () => {
    persisted = true;
  });

  const invalidEvents = [
    { ...responseEvent, source: "user-service" },
    { ...responseEvent, version: 2 },
    { ...responseEvent, eventId: "" },
    { ...responseEvent, data: null },
    { ...responseEvent, data: [] }
  ];

  for (const field of [
    "recipientId",
    "actorId",
    "groupId",
    "invitationId"
  ]) {
    invalidEvents.push({
      ...responseEvent,
      data: {
        ...responseEvent.data,
        [field]: "invalid-id"
      }
    });
  }

  for (const payload of [
    { status: "pending" },
    { status: "cancelled" },
    { actorId: invitationEvent.data.actorId }
  ]) {
    invalidEvents.push({
      ...responseEvent,
      data: {
        ...responseEvent.data,
        ...payload
      }
    });
  }

  for (const event of invalidEvents) {
    await assert.rejects(
      handleNotificationEvent(event),
      (error) => error.retryable === false
    );
  }

  assert.equal(persisted, false);
});

test("duplicate response key retries against the matching notification", async (t) => {
  const duplicate = Object.assign(new Error("duplicate"), {
    code: 11000
  });

  let matchedCount = 1;

  t.mock.method(
    Notification,
    "updateOne",
    async (filter, update, options) => {
      assert.deepEqual(filter, invitationFilter);

      if (options.upsert) {
        throw duplicate;
      }

      assert.equal(update.$setOnInsert, undefined);
      assert.equal(update.$set["data.status"], "accepted");

      return { matchedCount };
    }
  );

  await assert.doesNotReject(handleNotificationEvent(responseEvent));

  matchedCount = 0;

  await assert.rejects(
    handleNotificationEvent(responseEvent),
    (error) => error === duplicate
  );
});

test("invitation response database failures remain retryable", async (t) => {
  const databaseError = new Error("temporary database failure");

  t.mock.method(Notification, "updateOne", async () => {
    throw databaseError;
  });

  await assert.rejects(
    handleNotificationEvent(responseEvent),
    (error) => error === databaseError
  );

  assert.notEqual(databaseError.retryable, false);
});