import assert from "node:assert/strict";
import { test } from "node:test";
import Conversation from "../src/models/conversation.model.js";
import Message from "../src/models/message.model.js";

const senderId = "507f1f77bcf86cd799439011";
const conversationId = new Conversation()._id;

test("text messages reference a conversation by ObjectId", async () => {
  const message = new Message({
    conversationId: conversationId.toString(),
    senderId,
    content: " Hello "
  });
  await message.validate();
  assert.ok(message.conversationId.equals(conversationId));
  assert.equal(Message.schema.path("conversationId").options.ref, Conversation.modelName);
  assert.equal(message.messageType, "text");
  assert.equal(message.content, "Hello");
});

test("a group ID alone or an invalid conversation ID cannot identify a chat", async () => {
  for (const fields of [{ groupId: "group-1" }, { conversationId: "invalid" }]) {
    const message = new Message({ ...fields, senderId, content: "Hello" });
    await assert.rejects(message.validate(), /conversationId/);
  }
});

test("text requires content and media requires a media ID", async () => {
  const message = new Message({ conversationId, senderId, content: "  " });
  await assert.rejects(message.validate(), /content/);
  message.messageType = "media";
  await assert.rejects(message.validate(), /mediaId/);
  message.mediaId = "image-1";
  await message.validate();
});

test("history is indexed by conversation and newest message first", () => {
  const [keys] = Message.schema.indexes().find(([fields]) => fields.conversationId);
  assert.deepEqual(Object.entries(keys), [["conversationId", 1], ["createdAt", -1]]);
});
