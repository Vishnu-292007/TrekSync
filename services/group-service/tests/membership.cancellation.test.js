import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import Group from "../src/models/groupmodel.js";
import Invitation from "../src/models/invitationmodel.js";
import JoinRequest from "../src/models/joinrequestmodel.js";

import {
    respondToInvitation
} from "../src/services/invitationservice.js";

import {
    respondToJoinRequest
} from "../src/services/joinrequestservice.js";

test("Automatic cancellation of redundant membership requests", async (t) => {

    try {

        await mongoose.connect(
            "mongodb://127.0.0.1:27018/treksync_cancellation_test?replicaSet=rs0&directConnection=true"
        );

        await Group.init();
        await Invitation.init();
        await JoinRequest.init();

        for (const method of ["invitation", "joinRequest"]) {

            await t.test(`Join through ${method}`, async () => {

                const ownerId = new mongoose.Types.ObjectId();
                const userId = new mongoose.Types.ObjectId();

                let group;

                try {

                    group = await Group.create({
                        name: "Cancellation Test Group",
                        createdBy: ownerId,
                        visibility: "public",
                        maxMembers: 5,
                        members: [
                            {
                                userId: ownerId,
                                role: "owner"
                            }
                        ]
                    });

                    const invitation = await Invitation.create({
                        groupId: group._id,
                        invitedBy: ownerId,
                        invitedUser: userId,
                        status: "pending"
                    });

                    const joinRequest = await JoinRequest.create({
                        groupId: group._id,
                        requestedBy: userId,
                        status: "pending"
                    });

                    if (method === "invitation") {

                        await respondToInvitation(
                            invitation._id.toString(),
                            userId.toString(),
                            "accepted"
                        );

                    } else {

                        await respondToJoinRequest(
                            group._id.toString(),
                            joinRequest._id.toString(),
                            ownerId.toString(),
                            "approved"
                        );
                    }

                    const finalGroup = await Group.findById(
                        group._id
                    );

                    const finalInvitation = await Invitation.findById(
                        invitation._id
                    );

                    const finalRequest = await JoinRequest.findById(
                        joinRequest._id
                    );

                    assert.equal(finalGroup.members.length, 2);

                    assert.equal(
                        finalGroup.members.filter(
                            member => member.userId.equals(userId)
                        ).length,
                        1
                    );

                    if (method === "invitation") {

                        assert.equal(
                            finalInvitation.status,
                            "accepted"
                        );

                        assert.equal(
                            finalRequest.status,
                            "cancelled"
                        );

                        console.log(
                            "Redundant join request cancelled"
                        );

                    } else {

                        assert.equal(
                            finalInvitation.status,
                            "cancelled"
                        );

                        assert.equal(
                            finalRequest.status,
                            "approved"
                        );

                        console.log(
                            "Redundant invitation cancelled"
                        );
                    }

                } finally {

                    if (group) {

                        await Invitation.deleteMany({
                            groupId: group._id
                        });

                        await JoinRequest.deleteMany({
                            groupId: group._id
                        });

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