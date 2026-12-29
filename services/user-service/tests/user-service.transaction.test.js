import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../src/models/user.model.js";
import Outbox from "../src/models/outbox.model.js";
import {
  loginUserService,
  registerUserService,
} from "../src/services/user.service.js";

test("registration normalizes email and creates user and outbox event in one transaction", async () => {
  const originals = {
    startSession: mongoose.startSession,
    findOne: User.findOne,
    createUser: User.create,
    createOutbox: Outbox.create,
  };
  const session = {
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  };
  const calls = { duplicateQuery: null, userOptions: null, outboxOptions: null };
  mongoose.startSession = async () => session;
  User.findOne = (query) => {
    calls.duplicateQuery = query;
    return { session: (activeSession) => {
      assert.equal(activeSession, session);
      return null;
    } };
  };
  const userId = new mongoose.Types.ObjectId();
  User.create = async (documents, options) => {
    calls.userOptions = options;
    calls.userDocument = documents[0];
    return [{ _id: userId, name: documents[0].name }];
  };
  Outbox.create = async (documents, options) => {
    calls.outboxOptions = options;
    calls.event = documents[0];
    return documents;
  };

  try {
    const user = await registerUserService(
      "Alex Traveller",
      "  Alex@Example.com ",
      "+10000000000",
      "password-123",
    );
    assert.equal(user._id, userId);
    assert.deepEqual(calls.duplicateQuery, {
      $or: [{ email: "alex@example.com" }, { phone: "+10000000000" }],
    });
    assert.equal(calls.userDocument.email, "alex@example.com");
    assert.notEqual(calls.userDocument.password, "password-123");
    assert.equal(calls.userOptions.session, session);
    assert.equal(calls.outboxOptions.session, session);
    assert.match(calls.event.eventId, /^[0-9a-f-]{36}$/i);
    assert.equal(calls.event.eventType, "user.registered");
    assert.equal(calls.event.version, 1);
    assert.equal(calls.event.source, "user-service");
    assert.ok(calls.event.occurredAt instanceof Date);
    assert.deepEqual(calls.event.data, { userId: userId.toString(), name: "Alex Traveller" });
    assert.equal(calls.event.status, "pending");
  } finally {
    mongoose.startSession = originals.startSession;
    User.findOne = originals.findOne;
    User.create = originals.createUser;
    Outbox.create = originals.createOutbox;
  }
});

test("login normalizes email before lookup", async () => {
  const originalFindOne = User.findOne;
  const passwordHash = await bcrypt.hash("password-123", 4);
  let query;
  User.findOne = async (value) => {
    query = value;
    return { password: passwordHash };
  };
  try {
    const user = await loginUserService("  Alex@Example.com ", "password-123");
    assert.deepEqual(query, { email: "alex@example.com" });
    assert.equal(user.password, passwordHash);
  } finally {
    User.findOne = originalFindOne;
  }
});
