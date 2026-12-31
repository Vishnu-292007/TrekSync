import test from "node:test";
import assert from "node:assert/strict";
import {
  filterPublicGroups,
  getCreatedGroupDestination,
  getGroupFromResponse,
  getGroupPermissions,
  getGroupsFromResponse,
  getMemberActions,
  removeGroupRecord,
  validateGroupInput,
} from "./group.utils.js";

test("extracts group lists from supported Group Service response shapes", () => {
  const groups = [{ _id: "one" }];
  assert.equal(getGroupsFromResponse({ data: groups }), groups);
  assert.equal(getGroupsFromResponse({ data: { data: groups } }), groups);
  assert.equal(getGroupsFromResponse({ data: { groups } }), groups);
  assert.equal(getGroupsFromResponse({ data: { data: { groups } } }), groups);
  assert.equal(getGroupsFromResponse({ data: {} }), null);
});

test("extracts a group and rejects malformed details", () => {
  const group = { _id: "g1", name: "Hikers" };
  assert.equal(getGroupFromResponse({ data: { data: group } }), group);
  assert.equal(getGroupFromResponse({ data: { group } }), group);
  assert.throws(() => getGroupFromResponse({ data: [] }), /unexpected response/i);
});

test("resolves created group navigation and falls back when the response has no ID", () => {
  assert.equal(getCreatedGroupDestination({ data: { _id: "g/1" } }), "/groups/g%2F1");
  assert.equal(getCreatedGroupDestination({ data: { name: "No ID" } }), "/groups");
});

test("validates create and update group form constraints", () => {
  const valid = { name: "  Hikers ", description: "  Weekend walks ", visibility: "public", maxMembers: "8" };
  assert.deepEqual(validateGroupInput(valid).value, { ...valid, name: "Hikers", description: "Weekend walks", maxMembers: 8 });
  assert.equal(validateGroupInput({ ...valid, joinPolicy: "direct" }).value.joinPolicy, "direct");
  assert.equal(validateGroupInput({ ...valid, joinPolicy: "direct", visibility: "private" }).value.joinPolicy, undefined);
  assert.ok(validateGroupInput({ ...valid, joinPolicy: "invalid" }).error);
  assert.match(validateGroupInput({ ...valid, name: "  " }).error, /group name/i);
  assert.equal(validateGroupInput({ ...valid, description: "" }).value.description, "");
  assert.match(validateGroupInput({ ...valid, description: "x".repeat(1001) }).error, /description/i);
  assert.match(validateGroupInput({ ...valid, visibility: "hidden" }).error, /visibility/i);
  assert.match(validateGroupInput({ ...valid, maxMembers: "1" }).error, /between 2 and 100/i);
  assert.match(validateGroupInput({ ...valid, maxMembers: "1.5" }).error, /whole number/i);
  assert.match(validateGroupInput({ ...valid, maxMembers: "101" }, { editing: true }).error, /between 2 and 100/i);
  assert.equal(validateGroupInput({ ...valid, description: "" }, { editing: true }).value.description, "");
});

test("derives group permissions from the authenticated membership", () => {
  const group = { members: [
    { userId: "u-owner", role: "owner" },
    { userId: { _id: "u-admin" }, role: "admin" },
    { userId: "u-member", role: "member" },
  ] };
  assert.deepEqual(getGroupPermissions(group, "u-owner"), { role: "owner", isMember: true, isAdmin: true, isOwner: true });
  assert.deepEqual(getGroupPermissions(group, "u-admin"), { role: "admin", isMember: true, isAdmin: true, isOwner: false });
  assert.deepEqual(getGroupPermissions(group, "u-member"), { role: "member", isMember: true, isAdmin: false, isOwner: false });
  assert.deepEqual(getGroupPermissions(group, "u-other"), { role: null, isMember: false, isAdmin: false, isOwner: false });
});

test("limits member actions to the same roles allowed by Group Service", () => {
  assert.deepEqual(getMemberActions("owner", "admin", "admin-id", "owner-id"), {
    canChangeRole: true, canTransferOwnership: true, canRemove: true,
  });
  assert.deepEqual(getMemberActions("admin", "admin", "admin-id", "owner-id"), {
    canChangeRole: false, canTransferOwnership: false, canRemove: false,
  });
  assert.deepEqual(getMemberActions("admin", "member", "member-id", "owner-id"), {
    canChangeRole: false, canTransferOwnership: false, canRemove: false,
  });
  assert.deepEqual(getMemberActions("member", "member", "other", "member-id"), {
    canChangeRole: false, canTransferOwnership: false, canRemove: false,
  });
  assert.deepEqual(getMemberActions("owner", "member", "owner-id", "owner-id"), {
    canChangeRole: false, canTransferOwnership: false, canRemove: false,
  });
});

test("removes a responded invitation or join request from displayed records", () => {
  const records = [{ _id: "one" }, { _id: "two" }];
  assert.deepEqual(removeGroupRecord(records, "one"), [records[1]]);
  assert.equal(removeGroupRecord(records, "missing").length, 2);
});

test("filters public groups by name or description without case sensitivity", () => {
  const groups = [
    { name: "Coastal Walks", description: "Sea views" },
    { name: "Mountain crew", description: "Weekend hikes" },
  ];
  assert.deepEqual(filterPublicGroups(groups, " SEA "), [groups[0]]);
  assert.deepEqual(filterPublicGroups(groups, "mountain"), [groups[1]]);
  assert.equal(filterPublicGroups(groups, "").length, 2);
});
