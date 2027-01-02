import test from "node:test";
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../../../shared/auth/authStore.js";
import { registerAuthQueryClient } from "../../../../shared/auth/authCacheRegistry.js";
import api from "../../lib/axios.js";
import { groupQuery, refreshGroups, groupError } from "./useGroups.js";
import { respondToInvitation, respondToJoinRequest } from "./api/groups.api.js";

test("writes invalidate current group views, trip group selector and notification feed", async () => {
  const client = new QueryClient();
  const keys = [
    ...["my-groups", "public", "invitations"].map(view => groupQuery(view, "a").queryKey),
    groupQuery("detail", "a", "group").queryKey,
    groupQuery("requests", "a", "group").queryKey,
    ["notifications", "a", "unread-count"],
  ];
  const other = groupQuery("detail", "b", "group").queryKey;
  for (const key of [...keys, other]) client.setQueryData(key, []);
  await refreshGroups(client, "a");
  for (const key of keys) assert.equal(client.getQueryState(key).isInvalidated, true);
  assert.equal(client.getQueryState(other).isInvalidated, false);
  client.clear();
});

test("an old read is aborted before a newer result can be overwritten", async t => {
  const client = new QueryClient();
  const query = groupQuery("detail", "a", "one");
  const started = Promise.withResolvers();
  const late = Promise.withResolvers();
  const old = api.defaults.adapter;
  t.after(() => { api.defaults.adapter = old; client.clear(); });
  api.defaults.adapter = config => {
    started.resolve(config.signal);
    return late.promise;
  };
  const task = client.fetchQuery(query).catch(error => error);
  const signal = await started.promise;
  await refreshGroups(client, "a");
  assert.equal(signal.aborted, true);
  client.setQueryData(query.queryKey, { name: "current" });
  late.resolve({ data: { data: { _id: "one", members: [], name: "stale" } } });
  await task;
  assert.equal(client.getQueryData(query.queryKey).name, "current");
});

test("account changes and logout remove group records across registered clients", t => {
  const client = new QueryClient();
  const unregister = registerAuthQueryClient(client);
  const { setSession, clearSession } = useAuthStore.getState();
  t.after(() => { clearSession(); unregister(); });
  setSession({ user: { _id: "a" }, token: "a" });
  const a = groupQuery("invitations", "a").queryKey;
  const b = groupQuery("invitations", "b").queryKey;
  client.setQueryData(a, ["a"]);
  assert.equal(client.getQueryData(b), undefined);
  setSession({ user: { _id: "b" }, token: "b" });
  assert.equal(client.getQueryData(a), undefined);
  client.setQueryData(b, ["b"]);
  clearSession();
  assert.equal(client.getQueryData(b), undefined);
});

test("authenticated reads use cancellation and both decline operations pass the persisted ID", async t => {
  const { setSession, clearSession } = useAuthStore.getState();
  const old = api.defaults.adapter;
  t.after(() => { clearSession(); api.defaults.adapter = old; });
  setSession({ user: { _id: "a" }, token: "test-token" });
  const { signal } = new AbortController();
  const writes = [];
  api.defaults.adapter = async config => {
    assert.equal(config.headers.get("Authorization"), "Bearer test-token");
    if (config.method === "get") assert.equal(config.signal, signal);
    else writes.push([config.url, JSON.parse(config.data)]);
    return { data: { data: config.url.endsWith("/one") ? { _id: "one", members: [] } : [] } };
  };
  for (const view of ["my-groups", "detail", "invitations", "public", "requests"]) {
    await groupQuery(view, "a", "one").queryFn({ signal });
  }
  await respondToInvitation("invite", "rejected");
  await respondToJoinRequest("one", "request", "rejected");
  assert.deepEqual(writes, [
    ["/api/groups/invitations/invite/respond", { status: "rejected" }],
    ["/api/groups/one/join-requests/request/respond", { status: "rejected" }],
  ]);
});

test("the UI preserves conflict reasons and avoids surfacing internal errors", () => {
  assert.equal(groupError({ response: { status: 409, data: { message: "Invitation already exists" } } }), "Invitation already exists");
  assert.match(groupError({ isAxiosError: true }), /connect/);
  assert.match(groupError({ response: { status: 503, data: { message: "private" } } }), /temporarily unavailable/);
});

test("a late unauthorized response cannot sign out a replacement account", async t => {
  const { setSession, clearSession } = useAuthStore.getState();
  const previous = api.defaults.adapter;
  t.after(() => { api.defaults.adapter = previous; clearSession(); });
  setSession({ user: { _id: "first" }, token: "first" });
  api.defaults.adapter = async config => {
    setSession({ user: { _id: "second" }, token: "second" });
    throw Object.assign(new Error("expired"), { config, response: { status: 401 } });
  };
  await assert.rejects(api.get("/api/groups/my-groups"), /expired/);
  assert.equal(useAuthStore.getState().user?._id, "second");
});
