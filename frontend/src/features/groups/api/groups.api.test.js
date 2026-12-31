import test from "node:test";
import assert from "node:assert/strict";
import api from "../../../lib/axios.js";
import {
  createLink, listLinks, revokeLink, joinGroup, redeemLink,
  createGroup,
  deleteGroup,
  getGroupById,
  getMyGroups,
  getPendingInvitations,
  getPendingJoinRequests,
  getPublicGroups,
  inviteUser,
  leaveGroup,
  removeGroupMember,
  respondToInvitation,
  respondToJoinRequest,
  sendJoinRequest,
  transferGroupOwnership,
  updateGroup,
  updateGroupMemberRole,
} from "./groups.api.js";

async function withMockAdapter(run) {
  const previousAdapter = api.defaults.adapter;
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    return { config, data: { success: true }, headers: {}, status: 200, statusText: "OK" };
  };
  try {
    await run(calls);
  } finally {
    api.defaults.adapter = previousAdapter;
  }
}

test("Group API uses the same-origin APISIX base URL", () => {
  assert.equal(api.defaults.baseURL, "/");
});

test("list and detail reads use supported Group Service routes", async () => {
  await withMockAdapter(async (calls) => {
    await getMyGroups();
    await getGroupById("group/one");
    await getPublicGroups();
    await getPendingInvitations();
    await getPendingJoinRequests("group-one");
    assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
      ["get", "/api/groups/my-groups"],
      ["get", "/api/groups/group%2Fone"],
      ["get", "/api/groups/public"],
      ["get", "/api/groups/invitations/pending"],
      ["get", "/api/groups/group-one/join-requests/pending"],
    ]);
  });
});

test("create, invite, request responses, and group management preserve request payloads", async () => {
  await withMockAdapter(async (calls) => {
    const groupData = { name: "Hikers", description: "Walks", visibility: "public", maxMembers: 8 };
    await createGroup(groupData);
    await sendJoinRequest("group-one");
    await respondToJoinRequest("group-one", "request-one", "approved");
    await inviteUser("group-one", "traveller@example.com");
    await respondToInvitation("invite-one", "accepted");
    await updateGroup("group-one", groupData);
    await deleteGroup("group-one");
    await leaveGroup("group-one");
    await removeGroupMember("group-one", "user-two");
    await updateGroupMemberRole("group-one", "user-two", "admin");
    await transferGroupOwnership("group-one", "user-two");
    assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
      ["post", "/api/groups"],
      ["post", "/api/groups/group-one/join-requests"],
      ["patch", "/api/groups/group-one/join-requests/request-one/respond"],
      ["post", "/api/groups/group-one/invitations"],
      ["patch", "/api/groups/invitations/invite-one/respond"],
      ["patch", "/api/groups/group-one"],
      ["delete", "/api/groups/group-one"],
      ["delete", "/api/groups/group-one/leave"],
      ["delete", "/api/groups/group-one/members/user-two"],
      ["patch", "/api/groups/group-one/members/user-two/role"],
      ["patch", "/api/groups/group-one/ownership"],
    ]);
    assert.deepEqual(JSON.parse(calls[0].data), groupData);
    assert.deepEqual(JSON.parse(calls[1].data), {});
    assert.deepEqual(JSON.parse(calls[2].data), { status: "approved" });
    assert.deepEqual(JSON.parse(calls[3].data), { email: "traveller@example.com" });
    assert.deepEqual(JSON.parse(calls[4].data), { status: "accepted" });
    assert.deepEqual(JSON.parse(calls[9].data), { role: "admin" });
    assert.deepEqual(JSON.parse(calls[10].data), { newOwnerId: "user-two" });
  });
});

test("joining and link management keep redemption credentials out of URLs", async () => {
  await withMockAdapter(async calls => {
    await createLink("group");
    await listLinks("group");
    await revokeLink("group", "link");
    await joinGroup("group");
    await redeemLink("fixture");
    assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
      ["post", "/api/groups/group/invite-links"], ["get", "/api/groups/group/invite-links"],
      ["delete", "/api/groups/group/invite-links/link"], ["post", "/api/groups/group/join"],
      ["post", "/api/groups/invite-links/redeem"]
    ]);
    assert.deepEqual(JSON.parse(calls.at(-1).data), { token: "fixture" });
  });
});

test("API failures propagate to the page error handlers", async () => {
  const previousAdapter = api.defaults.adapter;
  api.defaults.adapter = async (config) => {
    const error = new Error("Service unavailable");
    error.config = config;
    error.response = { status: 503, data: { message: "Group Service unavailable" }, config };
    throw error;
  };
  try {
    await assert.rejects(getMyGroups(), /Service unavailable/);
  } finally {
    api.defaults.adapter = previousAdapter;
  }
});

test("a failed read can be retried successfully", async () => {
  const previousAdapter = api.defaults.adapter;
  let attempts = 0;
  api.defaults.adapter = async (config) => {
    attempts += 1;
    if (attempts === 1) {
      const error = new Error("Temporary gateway failure");
      error.config = config;
      error.response = { status: 503, data: { message: "Try again" }, config };
      throw error;
    }
    return { config, data: { data: [] }, headers: {}, status: 200, statusText: "OK" };
  };
  try {
    await assert.rejects(getMyGroups(), /Temporary gateway failure/);
    assert.deepEqual(await getMyGroups(), { data: [] });
    assert.equal(attempts, 2);
  } finally {
    api.defaults.adapter = previousAdapter;
  }
});
