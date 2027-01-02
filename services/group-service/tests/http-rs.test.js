import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { connectTestDatabase } from "./helpers/testDatabase.js";
import { startTestServices } from "./helpers/testServices.js";
import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";
import Outbox from "../src/models/outbox.model.js";
import { processOutbox } from "../src/workers/outbox.worker.js";

test("Independent group scopes and competing writes on rs0", async t => {
    const users = ["owner", "guest", "other"].map(name => ({
        _id: String(new mongoose.Types.ObjectId()),
        name,
        email: name + "@example.invalid"
    }));

    const [owner, guest, other] = users;
    const services = await startTestServices(t, users);
    const { request } = services;

    await connectTestDatabase("treksync_http_rs_test");

    const ids = [];

    t.after(async () => {
        try {
            const filter = { $in: ids };

            await Outbox.deleteMany({ "data.groupId": filter });
            await Invitation.deleteMany({ groupId: filter });
            await JoinRequest.deleteMany({ groupId: filter });
            await Group.deleteMany({ _id: filter });
        } finally {
            await mongoose.disconnect();
        }
    });

    await Promise.all([
        Group.init(),
        Invitation.init(),
        JoinRequest.init(),
        Outbox.init()
    ]);

    const create = async () => {
        const group = await request(owner, "POST", "", 201, {
            name: "Walks",
            visibility: "public",
            maxMembers: 2
        });

        ids.push(group._id);

        return "/" + group._id;
    };

    await t.test("rejects wrong signing algorithm and cross-group request IDs", async () => {
        const token = jwt.sign(
            { userId: owner._id },
            "unit-test",
            { expiresIn: 60 }
        );

        await request(token, "GET", "/my-groups", 401);

        const path = await create();

        const row = await request(
            guest,
            "POST",
            path + "/join-requests",
            201,
            {}
        );

        await request(
            owner,
            "PATCH",
            await create() + "/join-requests/" + row._id + "/respond",
            404,
            { status: "approved" }
        );

        assert.equal(
            (await JoinRequest.findById(row._id)).status,
            "pending"
        );
    });

    await t.test("simultaneous invites produce one creation event and two users cannot claim the last seat", async () => {
        const path = await create();

        const invite = user => request(
            owner,
            "POST",
            path + "/invitations",
            [201, 409],
            { invitedUser: user._id }
        );

        const invitations = (
            await Promise.all([invite(guest), invite(guest)])
        ).filter(Boolean);

        assert.equal(invitations.length, 1);

        const invitation = invitations[0];

        const filter = {
            eventType: "group.invitation.created",
            "data.invitationId": invitation._id
        };

        assert.equal(
            await Outbox.countDocuments(filter),
            1
        );

        const second = await invite(other);

        const accept = (user, row) => request(
            user,
            "PATCH",
            "/invitations/" + row._id + "/respond",
            [200, 409],
            { status: "accepted" }
        );

        const responses = await Promise.all([
            accept(guest, invitation),
            accept(other, second)
        ]);

        assert.equal(responses.filter(Boolean).length, 1);

        assert.equal(
            (await request(owner, "GET", path, 200)).members.length,
            2
        );

        const responseEvents = await Outbox.find({
            eventType: "group.invitation.responded",
            "data.invitationId": {
                $in: [invitation._id, second._id]
            }
        });

        assert.equal(responseEvents.length, 1);

        const responseEvent = responseEvents[0];

        assert.equal(responseEvent.data.status, "accepted");

        const acceptedInvitation = await Invitation.findById(
            responseEvent.data.invitationId
        );

        assert.equal(acceptedInvitation.status, "accepted");

        assert.equal(
            String(responseEvent.data.recipientId),
            String(acceptedInvitation.invitedUser)
        );

        assert.equal(
            String(responseEvent.data.actorId),
            String(acceptedInvitation.invitedUser)
        );

        assert.equal(
            String(responseEvent.data.groupId),
            String(acceptedInvitation.groupId)
        );

        // Recover a worker crash on the final claim.
        await Outbox.updateOne(filter, {
            status: "processing",
            lockedUntil: new Date(0),
            attempts: 10
        });

        let publishCalls = 0;

        const processed = await processOutbox({
            model: {
                updateMany: (q, update) =>
                    Outbox.updateMany({ ...q, ...filter }, update),

                findOneAndUpdate: (q, ...args) =>
                    Outbox.findOneAndUpdate(
                        { ...q, ...filter },
                        ...args
                    ),

                updateOne: (q, update) =>
                    Outbox.updateOne({ ...q, ...filter }, update)
            },

            publish: async () => {
                publishCalls++;
                throw new Error("Unexpected publish");
            }
        });

        assert.equal(processed, false);
        assert.equal(publishCalls, 0);

        assert.equal(
            (await Outbox.findOne(filter)).status,
            "failed"
        );
    });

    await t.test("declining an invitation creates exactly one response event", async () => {
        const path = await create();

        const invitation = await request(
            owner,
            "POST",
            path + "/invitations",
            201,
            { invitedUser: guest._id }
        );

        const responsePath =
            "/invitations/" + invitation._id + "/respond";

        await request(
            other,
            "PATCH",
            responsePath,
            403,
            { status: "rejected" }
        );

        const responseFilter = {
            eventType: "group.invitation.responded",
            "data.invitationId": invitation._id
        };

        assert.equal(
            await Outbox.countDocuments(responseFilter),
            0
        );

        await request(
            guest,
            "PATCH",
            responsePath,
            200,
            { status: "rejected" }
        );

        await request(
            guest,
            "PATCH",
            responsePath,
            409,
            { status: "rejected" }
        );

        assert.equal(
            await Outbox.countDocuments(responseFilter),
            1
        );

        const event = await Outbox.findOne(responseFilter);

        assert.equal(event.data.status, "rejected");
        assert.equal(String(event.data.recipientId), guest._id);
        assert.equal(String(event.data.actorId), guest._id);
        assert.equal(event.source, "group-service");
        assert.equal(event.version, 1);

        assert.equal(
            (await Invitation.findById(invitation._id)).status,
            "rejected"
        );

        assert.equal(
            (await request(owner, "GET", path, 200)).members.length,
            1
        );
    });

    if (process.env.GROUP_BROWSER_TEST === "true") {
        await t.test("two isolated Chrome contexts use the real Group HTTP API", async () => {
            const { verifySessions } = await import(
                "../../../scripts/tests/groups.browser.mjs"
            );

            const path = await create();

            await verifySessions(services, path, owner, guest);

            const group = await request(
                owner,
                "GET",
                path,
                200
            );

            assert.equal(
                group.members.find(
                    m => m.userId === guest._id
                )?.role,
                "member"
            );

            assert.equal(
                await Outbox.countDocuments({
                    eventType: "group.invitation.created",
                    "data.groupId": group._id
                }),
                1
            );

            assert.equal(
                await Outbox.countDocuments({
                    eventType: "group.invitation.responded",
                    "data.groupId": group._id
                }),
                1
            );
        });
    }
});