import assert from "node:assert/strict";
import { test } from "node:test";
import Conversation from "../src/models/conversation.model.js";

const alice = "507f1f77bcf86cd799439011";
const bob = "507f1f77bcf86cd799439012";

test("direct conversations derive the same key in either order", async () => {
  const first = new Conversation({ type: "direct", participants: [alice, bob] });
  const second = new Conversation({
    type: "direct",
    participants: [bob, alice.toUpperCase()],
    directKey: "ignored",
    groupId: "ignored"
  });
  await first.validate();
  await second.validate();

  assert.equal(first.directKey, [alice, bob].join("_"));
  assert.equal(second.directKey, first.directKey);
  assert.deepEqual([...second.participants], [bob, alice]);
  assert.equal(second.groupId, undefined);
});

test("direct conversations require exactly two distinct valid user IDs", async () => {
  for (const participants of [
    null, [], [alice], [alice, bob, "507f1f77bcf86cd799439013"],
    [alice, alice.toUpperCase()], [alice, "invalid"], [alice, null]
  ]) {
    const chat = new Conversation({ type: "direct", participants });
    await assert.rejects(chat.validate(), err => Boolean(err.errors?.participants));
  }
});

test("group conversations reference a group without storing membership", async () => {
  const group = new Conversation({ type: "group", groupId: " group-1 ", directKey: "ignored" });
  await group.validate();
  assert.equal(group.groupId, "group-1");
  assert.equal(group.directKey, undefined);
  assert.equal(group.participants.length, 0);

  group.participants = [alice, bob];
  await assert.rejects(group.validate(), /participants/);
  await assert.rejects(new Conversation({ type: "group", groupId: " " }).validate(), /groupId/);
});

test("conversation type is required and restricted to direct or group", async () => {
  for (const type of [undefined, "unknown"]) {
    await assert.rejects(new Conversation({ type, participants: [alice, bob] }).validate(), /type/);
  }
});

test("unique indexes apply separately to direct pairs and groups", () => {
  const indexes = Conversation.schema.indexes();
  for (const [field, type] of [["directKey", "direct"], ["groupId", "group"]]) {
    const [, options] = indexes.find(([keys]) => keys[field] === 1);
    assert.equal(options.unique, true);
    assert.deepEqual(options.partialFilterExpression, { type });
  }
  assert.ok(indexes.some(([keys]) => keys.participants === 1));
});
