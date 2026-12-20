import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";

import {
    respondToJoinRequest
} from "../src/services/joinrequestservice.js";

test("Join request approval rolls back when request save fails", async () => {

    const ownerId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();

    const originalSave = JoinRequest.prototype.save;

    let group;
    let invitation;
    let joinRequest;

    try {

        await mongoose.connect(
            "mongodb://127.0.0.1:27018/treksync_joinrequest_rollback_test?replicaSet=rs0&directConnection=true"
        );

        await Group.init();
        await Invitation.init();
        await JoinRequest.init();

        group = await Group.create({
            name: "Join Request Rollback Test",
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
            invitedUser: userId,
            status: "pending"
        });

        joinRequest = await JoinRequest.create({
            groupId: group._id,
            requestedBy: userId,
            status: "pending"
        });

        // Simulate failure after membership addition
        // and invitation cancellation.

        JoinRequest.prototype.save = async function (options) {

            assert.ok(options?.session);

            const updatedGroup = await Group.findById(
                group._id
            ).session(options.session);

            assert.equal(
                updatedGroup.members.some(
                    member => member.userId.equals(userId)
                ),
                true
            );

            const cancelledInvitation = await Invitation.findById(
                invitation._id
            ).session(options.session);

            assert.equal(
                cancelledInvitation.status,
                "cancelled"
            );

            throw new Error("Simulated join request save failure");
        };

        await assert.rejects(
            respondToJoinRequest(
                group._id.toString(),
                joinRequest._id.toString(),
                ownerId.toString(),
                "approved"
            ),
            /Simulated join request save failure/
        );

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
                member => member.userId.equals(userId)
            ),
            false
        );

        assert.equal(finalInvitation.status, "pending");

        assert.equal(finalRequest.status, "pending");

        assert.equal(finalRequest.reviewedBy, null);

        console.log("Join request membership addition rolled back");

        console.log("Invitation cancellation successfully rolled back");

        console.log("Join request remains pending");

    } finally {

        JoinRequest.prototype.save = originalSave;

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