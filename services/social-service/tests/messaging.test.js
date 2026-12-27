import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import { after, before, beforeEach, mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { closeGroupClient } from "../src/grpc/groupClient.js";
import Conversation from "../src/models/conversation.model.js";
import Message from "../src/models/message.model.js";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const userId = "507f1f77bcf86cd799439011";
const otherUserId = "507f1f77bcf86cd799439012";
const groupId = "507f1f77bcf86cd799439013";
const conversation = new Conversation({ type: "group", groupId });
const messagesPath = `/groups/${groupId}/messages`;
const groupServer = new grpc.Server();
const member = (call, done) => done(null, { group_exists: true, is_member: true });
const membership = mock.fn(member);
let server;
let baseUrl;

function bearer(payload = { userId }, expiresIn = "5m") {
  return "Bearer " + jwt.sign(payload, privateKey, { algorithm: "RS256", expiresIn });
}

before(async () => {
  const proto = fileURLToPath(new URL("../../../shared/proto/group.proto", import.meta.url));
  const definition = protoLoader.loadSync(proto, { keepCase: true });
  const { GroupService } = grpc.loadPackageDefinition(definition).group;
  groupServer.addService(GroupService.service, { ValidateGroupMembership: membership });
  const port = await new Promise((resolve, reject) => {
    groupServer.bindAsync("127.0.0.1:0", grpc.ServerCredentials.createInsecure(),
      (err, port) => err ? reject(err) : resolve(port));
  });

  // Only the loopback test transport bypasses TLS. No developer credentials are read.
  mock.property(process, "env", {
    ...process.env,
    GROUP_GRPC_ADDRESS: `127.0.0.1:${port}`,
    GROUP_GRPC_TIMEOUT_MS: "3000",
    GRPC_CA_PATH: "test-ca",
    GRPC_CLIENT_CERT_PATH: "test-cert",
    GRPC_CLIENT_KEY_PATH: "test-key"
  });
  mock.method(grpc.credentials, "createSsl", () => grpc.credentials.createInsecure());
  const readFile = fs.readFileSync;
  const keyUrl = new URL("../../../shared/keys/public.pem", import.meta.url);
  mock.method(fs, "readFileSync", (path, ...args) => {
    if (path.href === keyUrl.href) return publicKey;
    if (["test-ca", "test-cert", "test-key"].includes(path)) return Buffer.alloc(0);
    return readFile(path, ...args);
  });

  const { default: app } = await import("../src/app.js");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  membership.mock.resetCalls();
  membership.mock.mockImplementation(member);
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  closeGroupClient();
  groupServer.forceShutdown();
  mock.restoreAll();
});

async function request(method, path, { authorization = bearer(), body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (authorization) headers.Authorization = authorization;
  const response = await fetch(baseUrl + path, { method, headers, body: JSON.stringify(body) });
  return { status: response.status, ...await response.json() };
}

function expectError(result, status, code) {
  assert.equal(result.status, status);
  assert.equal(result.success, false);
  assert.equal(result.error.code, code);
}

test("all message routes require a signed, unexpired JWT with a user ID", async () => {
  const noExpiry = jwt.sign({ userId }, privateKey, { algorithm: "RS256" });
  for (const [method, path] of [
    ["GET", messagesPath], ["POST", messagesPath], ["DELETE", "/messages/" + groupId]
  ]) {
    for (const [authorization, code] of [
      [null, "AUTH_HEADER_MISSING"], ["Basic abc", "INVALID_AUTH_FORMAT"],
      ["Bearer invalid", "INVALID_TOKEN"], [bearer({ userId }, -1), "INVALID_TOKEN"],
      ["Bearer " + noExpiry, "INVALID_TOKEN_PAYLOAD"],
      [bearer({ userId: "bad-id" }), "INVALID_TOKEN_PAYLOAD"]
    ]) {
      expectError(await request(method, path, { authorization }), 401, code);
    }
  }
  assert.equal(membership.mock.callCount(), 0);
});

test("sending uses the authenticated sender and checks membership before saving", async t => {
  const upsert = t.mock.method(Conversation.collection, "findOneAndUpdate", async () => conversation.toObject());
  const insert = t.mock.method(Message.collection, "insertOne", async doc => ({ insertedId: doc._id }));
  const result = await request("POST", messagesPath, {
    body: { content: "  Hello  ", senderId: otherUserId }
  });
  assert.equal(result.status, 201);
  assert.equal(result.data.content, "Hello");
  assert.equal(result.data.senderId, userId);
  assert.equal(result.data.conversationId, conversation.id);
  assert.equal(membership.mock.callCount(), 1);
  const [call] = membership.mock.calls[0].arguments;
  assert.deepEqual(call.request, { group_id: groupId, user_id: userId });
  assert.deepEqual(upsert.mock.calls[0].arguments[0], { type: "group", groupId });
  assert.equal(insert.mock.callCount(), 1);
});

test("membership errors prevent conversation access and hide upstream details", async t => {
  const upsert = t.mock.method(Conversation, "findOneAndUpdate", async () => null);
  for (const [error, reply, status, code] of [
    [null, { group_exists: true, is_member: false }, 403, "NOT_GROUP_MEMBER"],
    [null, { group_exists: false }, 404, "GROUP_NOT_FOUND"],
    [grpc.status.INVALID_ARGUMENT, null, 400, "INVALID_ID"],
    [grpc.status.UNAVAILABLE, null, 503, "SERVICE_UNAVAILABLE"],
    [grpc.status.DEADLINE_EXCEEDED, null, 503, "SERVICE_UNAVAILABLE"]
  ]) {
    membership.mock.mockImplementation((call, done) => {
      done(error ? { code: error, details: "internal details" } : null, reply);
    });
    for (const method of ["GET", "POST"]) {
      const result = await request(method, messagesPath, {
        body: method === "POST" ? { content: "Hello" } : undefined
      });
      expectError(result, status, code);
      assert.doesNotMatch(result.message, /internal details/);
    }
  }
  assert.equal(upsert.mock.callCount(), 0);
});

test("a stalled membership check times out without writing a message", async t => {
  t.mock.property(process.env, "GROUP_GRPC_TIMEOUT_MS", "100");
  membership.mock.mockImplementation(() => {});
  const insert = t.mock.method(Message, "create", async () => null);
  const result = await request("POST", messagesPath, { body: { content: "Hello" } });
  expectError(result, 503, "SERVICE_UNAVAILABLE");
  assert.equal(insert.mock.callCount(), 0);
});

test("invalid content, limits and message IDs fail before making a group request", async () => {
  expectError(await request("POST", messagesPath, { body: { content: " " } }), 400, "EMPTY_MESSAGE");
  for (const limit of ["0", "101", "1.5", "abc"]) {
    expectError(await request("GET", messagesPath + "?limit=" + limit), 400, "INVALID_LIMIT");
  }
  expectError(await request("DELETE", "/messages/invalid"), 400, "INVALID_MESSAGE_ID");
  assert.equal(membership.mock.callCount(), 0);
});

test("history returns chronological pages and breaks timestamp ties by ID", async t => {
  t.mock.method(Conversation.collection, "findOneAndUpdate", async () => conversation.toObject());
  const createdAt = new Date();
  const rows = [1, 2, 3].map(() => ({
    _id: new mongoose.Types.ObjectId(), createdAt, conversationId: conversation._id
  }));
  const [oldest, middle, newest] = rows;
  const find = t.mock.method(Message.collection, "find", filter => ({
    toArray: async () => filter.$or ? [oldest] : [newest, middle, oldest]
  }));
  const first = await request("GET", messagesPath + "?limit=2");
  assert.equal(first.status, 200);
  assert.deepEqual(first.data.messages.map(m => m._id), [String(middle._id), String(newest._id)]);
  assert.equal(first.data.nextCursor, String(middle._id));
  assert.equal(first.data.hasMore, true);
  const [, options] = find.mock.calls[0].arguments;
  assert.deepEqual(options.sort, { createdAt: -1, _id: -1 });
  assert.equal(options.limit, 3);

  const lookup = t.mock.method(Message.collection, "findOne", async () => middle);
  const next = await request("GET", messagesPath + "?limit=2&cursor=" + first.data.nextCursor);
  assert.deepEqual(lookup.mock.calls[0].arguments[0], { _id: middle._id, conversationId: conversation._id });
  assert.deepEqual(find.mock.calls[1].arguments[0], {
    conversationId: conversation._id,
    $or: [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: middle._id } }]
  });
  assert.equal(next.data.messages[0]._id, String(oldest._id));
  assert.equal(next.data.hasMore, false);
  assert.equal(next.data.nextCursor, null);
});

test("history rejects malformed cursors and IDs outside the conversation", async t => {
  t.mock.method(Conversation.collection, "findOneAndUpdate", async () => conversation.toObject());
  t.mock.method(Message.collection, "findOne", async () => null);
  for (const cursor of ["invalid", otherUserId]) {
    expectError(await request("GET", messagesPath + "?cursor=" + cursor), 400, "INVALID_CURSOR");
  }
});

test("deletion requires both current membership and message ownership", async t => {
  const message = new Message({ senderId: userId, conversationId: conversation._id, content: "Hello" });
  t.mock.method(Message, "findById", async () => message);
  t.mock.method(Conversation, "findById", async () => conversation);
  const remove = t.mock.method(Message, "findOneAndDelete", async () => message);
  const path = "/messages/" + message.id;
  const denied = await request("DELETE", path, { authorization: bearer({ userId: otherUserId }) });
  expectError(denied, 403, "DELETE_NOT_ALLOWED");
  membership.mock.mockImplementationOnce((call, done) => done(null, { group_exists: true, is_member: false }));
  expectError(await request("DELETE", path), 403, "NOT_GROUP_MEMBER");
  assert.equal(remove.mock.callCount(), 0);

  const result = await request("DELETE", path);
  assert.equal(result.status, 200);
  assert.deepEqual(result.data, { messageId: message.id, conversationId: conversation.id, groupId });
  assert.deepEqual(remove.mock.calls[0].arguments[0], {
    _id: message.id, senderId: userId, conversationId: conversation._id
  });
  remove.mock.mockImplementation(async () => null);
  expectError(await request("DELETE", path), 404, "MESSAGE_NOT_FOUND");
});

test("closing an active gRPC client twice is safe and the next call reconnects", async t => {
  const close = t.mock.method(grpc.Client.prototype, "close");
  closeGroupClient();
  membership.mock.mockImplementation((call, done) => done(null, { group_exists: false }));
  expectError(await request("GET", messagesPath), 404, "GROUP_NOT_FOUND");
  close.mock.resetCalls();
  closeGroupClient();
  closeGroupClient();
  assert.equal(close.mock.callCount(), 1);
  expectError(await request("GET", messagesPath), 404, "GROUP_NOT_FOUND");
  assert.equal(membership.mock.callCount(), 2);
});
