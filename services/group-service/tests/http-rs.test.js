import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { connectTestDatabase } from "./helpers/testDatabase.js";
import { startTestServices } from "./helpers/testServices.js";
import InviteLink from "../src/models/inviteLink.js";
import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";
import Outbox from "../src/models/outbox.model.js";
import { processOutbox } from "../src/workers/outbox.worker.js";

test("Independent group scopes and competing writes on rs0", async t => {
    const users = ["owner", "guest", "other"].map(name => ({
        _id: String(new mongoose.Types.ObjectId()), name, email: name + "@example.invalid"
    }));
    const [owner, guest, other] = users;
    const services = await startTestServices(t, users);
    const { request } = services;
    await connectTestDatabase("treksync_http_rs_test");
    await t.test("readiness detects the isolated writable primary", async () => {
        const response = await fetch(new URL("/api/ready", services.base));
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { ready: true });
    });
    const ids = [];
    t.after(async () => {
        try {
            const filter = { $in: ids };
            await InviteLink.deleteMany({ groupId: filter });
            await Outbox.deleteMany({ "data.groupId": filter });
            await Invitation.deleteMany({ groupId: filter });
            await JoinRequest.deleteMany({ groupId: filter });
            await Group.deleteMany({ _id: filter });
        } finally { await mongoose.disconnect(); }
    });
    await Promise.all([InviteLink.init(), Group.init(), Invitation.init(), JoinRequest.init(), Outbox.init()]);
    const create = async () => {
        const group = await request(owner, "POST", "", 201, { name: "Walks", visibility: "public", maxMembers: 2 });
        ids.push(group._id);
        return "/" + group._id;
    };

    await t.test("rejects wrong signing algorithm and cross-group request IDs", async () => {
        const token = jwt.sign({ userId: owner._id }, "unit-test", { expiresIn: 60 });
        await request(token, "GET", "/my-groups", 401);
        const path = await create();
        const row = await request(guest, "POST", path + "/join-requests", 201, {});
        await request(owner, "PATCH", await create() + "/join-requests/" + row._id + "/respond", 404, { status: "approved" });
        assert.equal((await JoinRequest.findById(row._id)).status, "pending");
    });

    await t.test("simultaneous invites produce one event and two users cannot claim the last seat", async () => {
        const path = await create();
        const invite = user => request(owner, "POST", path + "/invitations", [201, 409], { invitedUser: user._id });
        const invitations = (await Promise.all([invite(guest), invite(guest)])).filter(Boolean);
        assert.equal(invitations.length, 1);
        const invitation = invitations[0];
        const filter = { "data.invitationId": invitation._id };
        assert.equal(await Outbox.countDocuments(filter), 1);
        const second = await invite(other);
        const accept = (user, row) => request(user, "PATCH", "/invitations/" + row._id + "/respond",
            [200, 409], { status: "accepted" });
        const responses = await Promise.all([accept(guest, invitation), accept(other, second)]);
        assert.equal(responses.filter(Boolean).length, 1);
        assert.equal((await request(owner, "GET", path, 200)).members.length, 2);

        // Recover a worker crash on the final claim without claiming unrelated rows.
        await Outbox.updateOne(filter, { status: "processing", lockedUntil: new Date(0), attempts: 10 });
        await processOutbox({ model: {
            updateMany: (q, update) => Outbox.updateMany({ ...q, ...filter }, update),
            findOneAndUpdate: (q, ...args) => Outbox.findOneAndUpdate({ ...q, ...filter }, ...args)
        }, publish: async () => { throw Error("Unexpected publish"); } });
        assert.equal((await Outbox.findOne(filter)).status, "failed");
    });

    await t.test("delayed or recovered claims skip obsolete invitations", async () => {
        for (const outcome of ["accepted", "rejected", "cancelled", "deleted", "expired"]) {
            const path = await create();
            const invite = await request(owner, "POST", path + "/invitations", 201, { email: other.email });
            const filter = { "data.invitationId": invite._id };
            if (outcome === "deleted") {
                await request(owner, "DELETE", path, 200);
            } else if (outcome === "expired") {
                // Simulate an existing timestamp without imposing a lifetime on new invitations.
                await Invitation.collection.updateOne({ _id: new mongoose.Types.ObjectId(invite._id) },
                    { $set: { expiresAt: new Date(0) } });
            } else if (outcome === "cancelled") {
                const row = await request(other, "POST", path + "/join-requests", 201, {});
                await request(owner, "PATCH", path + "/join-requests/" + row._id + "/respond", 200,
                    { status: "approved" });
            } else {
                await request(other, "PATCH", "/invitations/" + invite._id + "/respond", 200, { status: outcome });
            }
            await Outbox.updateOne(filter, { status: "processing", lockedUntil: new Date(0), attempts: 1 });
            let sends = 0;
            const run = () => processOutbox({ model: {
                updateMany: (q, update) => Outbox.updateMany({ ...q, ...filter }, update),
                findOneAndUpdate: (q, ...args) => Outbox.findOneAndUpdate({ ...q, ...filter }, ...args),
                updateOne: (...args) => Outbox.updateOne(...args)
            }, publish: async () => { sends++; } });
            assert.equal(await run(), true);
            assert.equal(await run(), false);
            const row = await Outbox.findOne(filter);
            assert.equal(row.status, "suppressed", outcome);
            assert.equal(row.lockToken, null);
            assert.equal(row.publishedAt, undefined);
            assert.equal(sends, 0);
        }
    });

    await t.test("direct joining is opt-in, capacity safe, and disabled on private groups", async () => {
        const path = await create();
        const join = (actor, code) => request(actor, "POST", path + "/join", code, {});
        await join(guest, 403);
        await request(owner, "PATCH", path, 200, { joinPolicy: "direct" });
        await request(guest, "POST", path + "/join-requests", 409, {});
        const results = await Promise.all([join(guest, [200,409]), join(guest, [200,409]), join(other, [200,409])]);
        assert.equal(results.filter(Boolean).length, 1);
        const group = await request(owner, "PATCH", path, 200, { visibility: "private" });
        assert.equal(group.joinPolicy, "approval");
        assert.equal(group.members.length, 2);
        await join(guest, 403);
        await request(owner, "PATCH", path, 400, { joinPolicy: "direct" });
    });

    await t.test("email expiry rejects stale responses, permits reinviting and preserves legacy rows", async () => {
        const path = await create();
        const send = body => request(owner, "POST", path + "/invitations", 201, body);
        const row = await send({ email: other.email });
        assert.ok(Math.abs(Date.parse(row.expiresAt) - Date.now() - 7 * 86400000) < 10000);
        await Invitation.updateOne({ _id: row._id }, { expiresAt: new Date(0) });
        const list = await request(other, "GET", "/invitations/pending", 200);
        assert.ok(!list.some(i => i._id === row._id));
        await request(other, "PATCH", "/invitations/" + row._id + "/respond", 410, { status: "accepted" });
        const legacy = await send({ invitedUser: other._id });
        assert.equal(legacy.expiresAt, undefined);
        assert.equal((await Invitation.findById(row._id)).status, "expired");
        await request(other, "PATCH", "/invitations/" + legacy._id + "/respond", 200, { status: "accepted" });
    });

    await t.test("links are one-use, revocable, authenticated and never expose stored hashes", async () => {
        const path = await create();
        await request(owner, "PATCH", path, 200, { visibility: "private" });
        const endpoint = path + "/invite-links";
        const issue = () => request(owner, "POST", endpoint, 201, {});
        const use = (actor, token, code) => request(actor, "POST", "/invite-links/redeem", code, { token });
        await request(guest, "POST", endpoint, 403, {});
        const first = await issue();
        assert.ok(Math.abs(Date.parse(first.expiresAt) - Date.now() - 86400000) < 10000);
        assert.match(first.token, /^[A-Za-z0-9_-]{43}$/);
        assert.ok(!JSON.stringify(await InviteLink.findById(first._id).select("+tokenHash")).includes(first.token));
        const [entry] = await request(owner, "GET", endpoint, 200);
        assert.equal(entry.tokenHash, undefined);
        assert.equal(entry.token, undefined);
        await use(null, first.token, 401);
        await request(owner, "DELETE", endpoint + "/" + first._id, 200);
        await use(guest, first.token, 410);
        const expired = await issue();
        await InviteLink.updateOne({ _id: expired._id }, { expiresAt: new Date(0) });
        await use(guest, expired.token, 410);
        const { token } = await issue();
        await use(owner, token, 409);
        const attempts = await Promise.all([guest, other].map(user => use(user, token, [200,410])));
        assert.equal(attempts.filter(Boolean).length, 1);
        await use(guest, token, 410);
        const next = await issue();
        await use(attempts[0] ? other : guest, next.token, 409);
        assert.equal((await InviteLink.findById(next._id)).status, "active");
        await request(owner, "DELETE", path, 200);
        await use(other, next.token, 410);
    });

    await t.test("Notification consumes invitation once and reconciles via Group mTLS", async t => {
        const { notificationCheck } = await import("./helpers/notificationCheck.js");
        await notificationCheck(t, services, await create(), owner, other);
    });

    if (process.env.GROUP_BROWSER_TEST === "true") {
        await t.test("two isolated Chrome contexts use the real Group HTTP API", async () => {
            const { verifySessions } = await import("../../../scripts/tests/groups.browser.mjs");
            const path = await create();
            await verifySessions(services, path, owner, guest);
            const group = await request(owner, "GET", path, 200);
            assert.equal(group.members.find(m => m.userId === guest._id)?.role, "member");
            assert.equal(await Outbox.countDocuments({ "data.groupId": group._id }), 1);
        });
    }
});
