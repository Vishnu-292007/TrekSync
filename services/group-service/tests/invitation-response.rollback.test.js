import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import { connectTestDatabase } from "./helpers/testDatabase.js";

import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";
import Outbox from "../src/models/outbox.model.js";

import {
    respondToInvitation
} from "../src/services/invitationservice.js";

test("Invitation response and outbox transaction rollback", async t => {

    await connectTestDatabase("treksync_rollback_test");

    try {

        await Promise.all([
            Group.init(),
            Invitation.init(),
            JoinRequest.init(),
            Outbox.init()
        ]);

        for (const status of ["accepted", "rejected"]) {

            await t.test(`${status} response rolls back when outbox save fails`, async () => {

                const ownerId = new mongoose.Types.ObjectId();
                const invitedUserId = new mongoose.Types.ObjectId();

                const originalSave = Outbox.prototype.save;

                let group;
                let invitation;
                let joinRequest;
                let outboxWriteObserved = false;

                try {

                    group = await Group.create({
                        name: "Response Rollback Test",
                        createdBy: ownerId,
                        visibility: "public",
                        maxMembers: 3,
                        members: [
                            {
                                userId: ownerId,
                                role: "owner"
                            }
                        ]
                    });

                    invitation = await Invitation.create({
                        groupId: group._id,
                        invitedBy: ownerId,
                        invitedUser: invitedUserId,
                        status: "pending"
                    });

                    joinRequest = await JoinRequest.create({
                        groupId: group._id,
                        requestedBy: invitedUserId,
                        status: "pending"
                    });

                    const eventFilter = {
                        eventType: "group.invitation.responded",
                        "data.invitationId": invitation._id
                    };

                    Outbox.prototype.save = async function (options) {

                        assert.ok(options?.session);

                        assert.equal(
                            this.eventType,
                            "group.invitation.responded"
                        );

                        assert.equal(this.data.status, status);

                        const updatedInvitation =
                            await Invitation.findById(
                                invitation._id
                            ).session(options.session);

                        assert.equal(
                            updatedInvitation.status,
                            status
                        );

                        const updatedGroup = await Group.findById(
                            group._id
                        ).session(options.session);

                        assert.equal(
                            updatedGroup.members.length,
                            status === "accepted" ? 2 : 1
                        );

                        const updatedRequest =
                            await JoinRequest.findById(
                                joinRequest._id
                            ).session(options.session);

                        assert.equal(
                            updatedRequest.status,
                            status === "accepted"
                                ? "cancelled"
                                : "pending"
                        );

                        // Persist the event inside the transaction,
                        // then simulate a failure before commit.

                        await originalSave.call(this, options);

                        assert.equal(
                            await Outbox.countDocuments(
                                eventFilter
                            ).session(options.session),
                            1
                        );

                        outboxWriteObserved = true;

                        throw new Error(
                            "Simulated response outbox failure"
                        );
                    };

                    await assert.rejects(
                        respondToInvitation(
                            invitation._id.toString(),
                            invitedUserId.toString(),
                            status
                        ),
                        /Simulated response outbox failure/
                    );

                    assert.equal(outboxWriteObserved, true);

                    const finalGroup = await Group.findById(
                        group._id
                    );

                    const finalInvitation =
                        await Invitation.findById(invitation._id);

                    const finalRequest =
                        await JoinRequest.findById(joinRequest._id);

                    assert.equal(finalGroup.members.length, 1);
                    assert.equal(finalInvitation.status, "pending");
                    assert.equal(finalRequest.status, "pending");

                    assert.equal(
                        await Outbox.countDocuments(eventFilter),
                        0
                    );

                    // Restore normal persistence and verify retry.

                    Outbox.prototype.save = originalSave;

                    await respondToInvitation(
                        invitation._id.toString(),
                        invitedUserId.toString(),
                        status
                    );

                    assert.equal(
                        (await Invitation.findById(invitation._id)).status,
                        status
                    );

                    assert.equal(
                        await Outbox.countDocuments(eventFilter),
                        1
                    );

                    assert.equal(
                        (await Group.findById(group._id)).members.length,
                        status === "accepted" ? 2 : 1
                    );

                } finally {

                    Outbox.prototype.save = originalSave;

                    if (invitation) {
                        await Outbox.deleteMany({
                            "data.invitationId": invitation._id
                        });
                    }

                    if (joinRequest) {
                        await JoinRequest.deleteOne({
                            _id: joinRequest._id
                        });
                    }

                    if (invitation) {
                        await Invitation.deleteOne({
                            _id: invitation._id
                        });
                    }

                    if (group) {
                        await Group.deleteOne({
                            _id: group._id
                        });
                    }
                }
            });
        }

    } finally {
        await mongoose.disconnect();
    }
});