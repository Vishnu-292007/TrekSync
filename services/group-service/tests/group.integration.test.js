import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { connectTestDatabase } from "./helpers/testDatabase.js";
import { startTestServices } from "./helpers/testServices.js";
import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";
import Outbox from "../src/models/outbox.model.js";
import { processOutbox } from "../src/workers/outbox.worker.js";
import { validateGroupMembership } from "../src/grpc/groupHandlers.js";

const id = () => String(new mongoose.Types.ObjectId());
const people = ["Owner", "Invitee", "Requester", "Traveller"].map(name =>
    ({ _id: id(), name, email: name.toLowerCase() + "@example.invalid" }));
const [owner, guest, other, fourth] = people;

test("Group REST, User mTLS and replica-set persistence", async t => {
    const { request, sign } = await startTestServices(t, people);
    await connectTestDatabase("treksync_group_api_test");
    const owned = { createdBy: owner._id };
    const groupIds = [];
    t.after(async () => {
        try {
            const groups = { $in: groupIds };
            await Outbox.deleteMany({ "data.groupId": groups });
            await Invitation.deleteMany({ groupId: groups });
            await JoinRequest.deleteMany({ groupId: groups });
            await Group.deleteMany(owned);
        } finally {
            await mongoose.disconnect();
        }
    });
    await Promise.all([Group.init(), Invitation.init(), JoinRequest.init(), Outbox.init()]);
    const create = async (visibility, maxMembers = 3) => {
        const group = await request(owner, "POST", "", 201, { name: "Test group", visibility, maxMembers });
        groupIds.push(group._id);
        assert.equal(group.members[0].role, "owner");
        assert.equal(group.members[0].userId, owner._id);
        return "/" + group._id;
    };
    const invite = (actor, path, user, status) => request(actor, "POST", path + "/invitations", status,
        { email: " " + user.email.toUpperCase() + " " });
    const respond = (actor, invitation, status, code) =>
        request(actor, "PATCH", "/invitations/" + invitation._id + "/respond", code, { status });
    const review = (actor, path, join, status, code) =>
        request(actor, "PATCH", path + "/join-requests/" + join._id + "/respond", code, { status });

    await t.test("all routes require authentication, reject invalid claims and disallow unsafe inputs", async () => {
        const path = "/" + id();
        for (const [method, suffix] of [
            ["POST", path + "/join"], ["POST", "/invite-links/redeem"],
            ["GET", path + "/invite-links"], ["POST", path + "/invite-links"],
            ["DELETE", path + "/invite-links/" + id()],
            ["POST", ""], ["GET", "/my-groups"], ["GET", "/public"], ["GET", "/invitations/pending"],
            ["GET", path], ["PATCH", path], ["DELETE", path], ["POST", path + "/invitations"],
            ["PATCH", "/invitations/" + id() + "/respond"], ["POST", path + "/join-requests"],
            ["PATCH", path + "/join-requests/" + id() + "/respond"], ["GET", path + "/join-requests/pending"],
            ["DELETE", path + "/leave"], ["DELETE", path + "/members/" + id()],
            ["PATCH", path + "/members/" + id() + "/role"], ["PATCH", path + "/ownership"]
        ]) await request(null, method, suffix, 401);
        for (const token of ["invalid", sign("invalid"), sign(owner._id, -1)]) {
            await request(token, "GET", "/my-groups", 401);
        }
        await request(owner, "GET", "/bad", 400);
        await request(owner, "GET", path, 404);
        for (const fields of [{ name: " " }, { name: "A", members: [] }, { name: "A", maxMembers: 1 },
            { name: "A", visibility: "hidden" }, { name: { $ne: null } }]) {
            await request(owner, "POST", "", 400, fields);
        }
    });

    const path = await create("private");
    const groupId = path.slice(1);
    await t.test("private membership, owner update, public projection and capacity validation", async () => {
        await request(guest, "GET", path, 403);
        await request(guest, "POST", path + "/join-requests", 403, {});
        assert.ok(!(await request(guest, "GET", "/public", 200)).some(g => g._id === groupId));
        await request(owner, "PATCH", path, 400, { createdBy: other._id });
        await request(owner, "PATCH", path, 400, { maxMembers: 101 });
        await request(owner, "DELETE", path + "/leave", 403);
        const group = await request(owner, "PATCH", path, 200, { name: "Trail\nCrew" });
        assert.equal(group.name, "Trail\nCrew");
        assert.equal((await request(owner, "GET", "/my-groups", 200))[0]._id, groupId);
    });

    await t.test("real User RPC lookup rejects missing users and self-invitations", async () => {
        await invite(owner, path, { email: "missing@example.invalid" }, 404);
        await request(owner, "POST", path + "/invitations", 404, { invitedUser: id() });
        await invite(owner, path, owner, 409);
        await invite(guest, path, other, 403);
    });

    await t.test("failed outbox save rolls back invitation and event together", async t => {
        const save = Outbox.prototype.save;
        let observed = false;
        t.mock.method(Outbox.prototype, "save", async function (options) {
            await save.call(this, options);
            observed = !!await Invitation.exists({ _id: this.data.invitationId }).session(options.session);
            throw new Error("Simulated failure after both inserts");
        });
        await invite(owner, path, guest, 500);
        assert.equal(observed, true);
        assert.equal(await Invitation.countDocuments({ groupId }), 0);
        assert.equal(await Outbox.countDocuments({ "data.groupId": groupId }), 0);
    });

    const invitation = await invite(owner, path, guest, 201);
    await t.test("invitee-only pending list and transaction-bound event, duplicate protection", async () => {
        await invite(owner, path, guest, 409);
        const [pending] = await request(guest, "GET", "/invitations/pending", 200);
        assert.equal(pending._id, invitation._id);
        assert.equal(pending.groupId._id, groupId);
        assert.equal((await request(other, "GET", "/invitations/pending", 200)).length, 0);
        await respond(other, invitation, "accepted", 403);
        await respond(guest, invitation, "approved", 400);
        const [event] = await Outbox.find({ "data.groupId": groupId });
        assert.equal(String(event.data.invitationId), invitation._id);
        assert.equal(String(event.data.recipientId), guest._id);
        assert.equal(event.data.groupName, "Trail Crew");
        await assert.rejects(Outbox.create({ occurredAt: new Date(), data: event.data }), { code: 11000 });
    });

    await t.test("competing publishers and expired leases reuse one logical event and fence stale writes", async () => {
        const filter = { "data.invitationId": invitation._id };
        // Limit every worker operation to this test's own outbox row.
        const model = {
            updateMany: (where, set) => Outbox.updateMany({ ...filter, ...where }, set),
            findOneAndUpdate: (where, ...args) => Outbox.findOneAndUpdate({ ...filter, ...where }, ...args),
            updateOne: (...args) => Outbox.updateOne(...args)
        };
        const acquired = Promise.withResolvers();
        const release = Promise.withResolvers();
        const ids = [];
        const publish = async (_, __, data, options) => {
            assert.equal(String(data.recipientId), guest._id);
            ids.push(options.eventId);
            if (ids.length === 1) {
                acquired.resolve();
                await release.promise;
                throw Error("late failure");
            }
        };
        const first = processOutbox({ model, publish });
        await acquired.promise;
        await processOutbox({ model, publish });
        assert.equal(ids.length, 1);
        await Outbox.updateOne(filter, { lockedUntil: new Date(0) });
        await processOutbox({ model, publish });
        release.resolve();
        await first;
        assert.equal(ids.length, 2);
        assert.equal(ids[0], ids[1]);
        assert.equal((await Outbox.findOne(filter)).status, "published");
    });

    await t.test("simultaneous acceptance gives one membership, confirmed by two reads and Trip RPC handler", async () => {
        const outcomes = await Promise.all([1, 2].map(() => respond(guest, invitation, "accepted", [200, 409])));
        assert.equal(outcomes.filter(Boolean).length, 1);
        assert.equal((await Invitation.findById(invitation._id)).status, "accepted");
        for (let i = 0; i < 2; i++) {
            const group = await request(guest, "GET", path, 200);
            assert.equal(group.members.filter(m => m.userId === guest._id).length, 1);
            assert.equal(group.members.find(m => m.userId === guest._id).name, guest.name);
        }
        await validateGroupMembership({ request: { group_id: groupId, user_id: guest._id } }, (err, result) => {
            assert.ifError(err);
            assert.deepEqual(result, { group_exists: true, is_member: true, role: "member" });
        });
        await invite(owner, path, guest, 409);
        await respond(guest, invitation, "rejected", 409);
    });

    await t.test("member and admin restrictions, transfer, leave, removal and owner-only deletion", async () => {
        const member = path + "/members/" + guest._id;
        await request(guest, "PATCH", path, 403, { name: "X" });
        await request(guest, "DELETE", path + "/members/" + owner._id, 403);
        await request(guest, "PATCH", member + "/role", 403, { role: "admin" });
        await invite(guest, path, other, 403);
        await request(owner, "PATCH", member + "/role", 400, { role: "owner" });
        await request(owner, "PATCH", member + "/role", 200, { role: "admin" });
        await request(guest, "PATCH", path, 200, { description: "New" });
        await request(guest, "DELETE", path, 403);
        await request(guest, "DELETE", path + "/members/" + owner._id, 403);
        await request(guest, "PATCH", path + "/ownership", 403, { newOwnerId: guest._id });
        const declined = await invite(guest, path, other, 201);
        await respond(other, declined, "rejected", 200);
        await respond(other, declined, "accepted", 409);
        await respond(other, await invite(guest, path, other, 201), "accepted", 200);
        await request(owner, "PATCH", path, 409, { maxMembers: 2 });
        await invite(owner, path, fourth, 409);
        const target = path + "/members/" + other._id;
        await request(owner, "PATCH", target + "/role", 200, { role: "admin" });
        await request(guest, "DELETE", target, 403);
        await request(owner, "PATCH", target + "/role", 200, { role: "member" });
        await request(guest, "DELETE", target, 403);
        await request(owner, "DELETE", target, 200);
        const transferred = await request(owner, "PATCH", path + "/ownership", 200, { newOwnerId: guest._id });
        assert.deepEqual(transferred.members.map(m => m.role), ["admin", "owner"]);
        await request(owner, "DELETE", path + "/leave", 200);
        await request(guest, "DELETE", path, 200);
        assert.equal(await Invitation.countDocuments({ groupId }), 0);
        await request(guest, "GET", path, 404);
    });

    await t.test("public discovery and join requests respect scope, moderation and capacity", async () => {
        const path = await create("public", 2);
        const join = path + "/join-requests";
        const discover = async user => (await request(user, "GET", "/public", 200)).find(g => g._id === path.slice(1));
        await request(guest, "POST", join, 400, { requestedBy: other._id });
        const first = await request(guest, "POST", join, 201, {});
        await request(guest, "POST", join, 409, {});
        const entry = await discover(guest);
        assert.equal(entry.memberCount, 1);
        assert.equal(entry.members, undefined);
        assert.equal(entry.hasPendingRequest, true);
        assert.equal((await discover(other)).hasPendingRequest, false);
        await review(other, path, first, "approved", 403);
        await request(guest, "GET", join + "/pending", 403);
        const [pending] = await request(owner, "GET", join + "/pending", 200);
        assert.deepEqual(pending.requestedBy, { _id: guest._id, name: guest.name });
        await review(owner, path, first, "rejected", 200);
        await review(owner, path, first, "approved", 409);
        const second = await request(guest, "POST", join, 201, {});
        const third = await request(other, "POST", join, 201, {});
        const pendingInvite = await invite(owner, path, fourth, 201);
        await review(owner, path, second, "approved", 200);
        await review(owner, path, third, "approved", 409);
        await respond(fourth, pendingInvite, "accepted", 409);
        await request(fourth, "POST", join, 409, {});
        await review(guest, path, third, "rejected", 403);
        assert.equal((await discover(guest)).isMember, true);
        assert.equal((await discover(guest)).memberCount, 2);
        await request(owner, "DELETE", path, 200);
        assert.equal(await JoinRequest.countDocuments({ groupId: path.slice(1) }), 0);
    });
});
