import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";

import {
    respondToInvitation
} from "../src/services/invitationservice.js";

test("Invitation acceptance rolls back when invitation save fails", async () => {

    const ownerId = new mongoose.Types.ObjectId();
    const invitedUserId = new mongoose.Types.ObjectId();

    const originalSave = Invitation.prototype.save;

    let group;
    let invitation;
    let joinRequest;

    let membershipWriteObserved = false;

    try {

        await mongoose.connect(
            "mongodb://127.0.0.1:27018/treksync_rollback_test?replicaSet=rs0&directConnection=true"
        );

        await Group.init();
        await Invitation.init();
        await JoinRequest.init();

        group = await Group.create({
            name: "Rollback Test Group",
            description: "Automated transaction rollback test",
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

        // Simulate failure after membership addition
        // and join request cancellation.

        Invitation.prototype.save = async function (options) {

            assert.ok(options?.session);

            const updatedGroup = await Group.findById(
                group._id
            ).session(options.session);

            membershipWriteObserved = updatedGroup.members.some(
                member => member.userId.equals(invitedUserId)
            );

            assert.equal(membershipWriteObserved, true);

            const cancelledRequest = await JoinRequest.findById(
                joinRequest._id
            ).session(options.session);

            assert.equal(cancelledRequest.status, "cancelled");

            throw new Error("Simulated invitation save failure");
        };

        await assert.rejects(
            respondToInvitation(
                invitation._id.toString(),
                invitedUserId.toString(),
                "accepted"
            ),
            /Simulated invitation save failure/
        );

        assert.equal(membershipWriteObserved, true);

        const finalGroup = await Group.findById(
            group._id
        );

        const finalInvitation = await Invitation.findById(
            invitation._id
        );

        const finalRequest = await JoinRequest.findById(
            joinRequest._id
        );

        assert.equal(finalGroup.members.length, 1);

        assert.equal(
            finalGroup.members.some(
                member => member.userId.equals(invitedUserId)
            ),
            false
        );

        assert.equal(finalInvitation.status, "pending");

        assert.equal(finalRequest.status, "pending");

        console.log("Membership write observed inside transaction");

        console.log("Membership write successfully rolled back");

        console.log("Invitation remains pending");

        console.log("Join request cancellation successfully rolled back");

    } finally {

        Invitation.prototype.save = originalSave;

        try {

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

        } finally {

            await mongoose.disconnect();
        }
    }
});