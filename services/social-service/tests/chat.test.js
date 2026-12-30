import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { io } from "socket.io-client";
import Conversation from "../src/models/conversation.model.js";
import Message from "../src/models/message.model.js";
import Media from "../src/models/media.model.js";
import {
  baseUrl, server, bearer, request, expectError, membership, groupId, userId, otherUserId
} from "./helpers/socialApi.js";

const conversation = new Conversation({ type: "group", groupId });
const path = "/groups/" + groupId + "/messages";

test("attachments must be ready, owned by the sender and in this group", async t => {
  t.mock.method(Conversation.collection, "findOneAndUpdate", async () => conversation.toObject());
  const insert = t.mock.method(Message.collection, "insertOne", async row => ({ insertedId: row._id }));
  const mediaId = "607f1f77bcf86cd799439011";
  const find = t.mock.method(Media.collection, "findOne", async () => null);
  expectError(await request("POST", path, { body: { mediaId: {} } }), 400, "INVALID_MEDIA_ID");
  expectError(await request("POST", path, { body: { mediaId } }), 404, "MEDIA_NOT_FOUND");
  assert.equal(insert.mock.callCount(), 0);
  const [filter] = find.mock.calls[0].arguments;
  assert.deepEqual({ ...filter, _id: String(filter._id) }, {
    _id: mediaId, uploadedBy: userId, groupId, status: "ready"
  });
  find.mock.mockImplementation(async () => ({ _id: mediaId }));
  for (const content of [undefined, "A view"]) {
    const result = await request("POST", path, { body: { mediaId, content } });
    assert.equal(result.status, 201);
    assert.equal(result.data.mediaId, mediaId);
    assert.equal(result.data.messageType, "media");
    assert.equal(result.data.content, content ?? "");
  }
});

test("two signed-in members see HTTP sends and deletions live, removed members lose access", { timeout: 12000 }, async t => {
  const { initializeSocket } = await import("../src/socket/index.js");
  const { default: app } = await import("../src/app.js");
  const sockets = initializeSocket(server);
  app.set("io", sockets);
  const members = new Set([userId, otherUserId]);
  membership.mock.mockImplementation((call, done) =>
    done(null, { group_exists: true, is_member: members.has(call.request.user_id) }));
  t.mock.method(Conversation.collection, "findOneAndUpdate", async () => conversation.toObject());
  let row;
  t.mock.method(Message.collection, "insertOne", async doc => {
    row = doc;
    return { insertedId: doc._id };
  });
  t.mock.method(Message, "findById", async () => row);
  t.mock.method(Conversation, "findById", async () => conversation);
  t.mock.method(Message, "findOneAndDelete", async () => row);

  const clients = [];
  t.after(async () => {
    for (const client of clients) client.disconnect();
    app.set("io", null);
    await new Promise(resolve => sockets.close(resolve));
  });
  for (const id of [userId, otherUserId, "abcd12345678901234567890"]) {
    const socket = io(baseUrl, { auth: { token: bearer({ userId: id }).slice(7) },
      transports: ["websocket"], reconnection: false, forceNew: true });
    clients.push(socket);
    await once(socket, "connect");
    const ack = await socket.timeout(3000).emitWithAck("group:join", { groupId });
    assert.equal(ack.success, members.has(id));
  }
  const [sender, peer, outside] = clients;
  const leaked = t.mock.fn();
  outside.on("message:new", leaked);
  const incoming = Promise.all([once(sender, "message:new"), once(peer, "message:new")]);
  const sent = await request("POST", path, { body: { content: "See you there" } });
  assert.equal(sent.status, 201);
  for (const [event] of await incoming) {
    assert.equal(event.message._id, sent.data._id);
    assert.equal(event.message.senderId, userId);
  }
  const deleted = once(peer, "message:deleted");
  const result = await request("DELETE", "/messages/" + sent.data._id);
  assert.equal(result.status, 200);
  assert.equal((await deleted)[0].messageId, sent.data._id);
  members.delete(otherUserId);
  peer.on("message:new", leaked);
  const revoked = once(peer, "group:access-lost");
  await request("POST", path, { body: { content: "Private" } });
  assert.deepEqual((await revoked)[0], { groupId });
  assert.equal(leaked.mock.callCount(), 0);
});
