import mongoose from "mongoose";
import Group from "../models/groupmodel.js";
import JoinRequest from "../models/joinrequestmodel.js";
import Invitation from "../models/invitationmodel.js";

const sendJoinRequest = async (groupId, userId) => {

    if (!mongoose.isObjectIdOrHexString(groupId)) {
        const error = new Error("Invalid group ID");
        error.statusCode = 400;
        throw error;
    }

    if (!mongoose.isObjectIdOrHexString(userId)) {
        const error = new Error("Invalid user ID");
        error.statusCode = 401;
        throw error;
    }

    try {

        return await mongoose.connection.transaction(async (session) => {

            const group = await Group.findById(groupId)
                .session(session);

            if (!group) {
                const error = new Error("Group not found");
                error.statusCode = 404;
                throw error;
            }

            if (group.visibility !== "public") {
                const error = new Error(
                    "Cannot request to join a private group"
                );
                error.statusCode = 403;
                throw error;
            }

            if (group.joinPolicy === "direct") {
                throw Object.assign(new Error("This group supports direct joining"), { statusCode: 409 });
            }

            const existingMember = group.members.find(
                member => member.userId.equals(userId)
            );

            if (existingMember) {
                const error = new Error("User is already a group member");
                error.statusCode = 409;
                throw error;
            }

            if (group.members.length >= group.maxMembers) {
                const error = new Error("Group has reached maximum capacity");
                error.statusCode = 409;
                throw error;
            }

            const existingRequest = await JoinRequest.findOne({
                groupId,
                requestedBy: userId,
                status: "pending"
            }).session(session);

            if (existingRequest) {
                const error = new Error("Join request already exists");
                error.statusCode = 409;
                throw error;
            }

            const updatedGroup = await Group.findOneAndUpdate(
                {
                    _id: groupId,

                    visibility: "public",

                    "members.userId": { $ne: userId },

                    $expr: {
                        $lt: [
                            { $size: "$members" },
                            "$maxMembers"
                        ]
                    }
                },
                {
                    $inc: { __v: 1 }
                },
                {
                    session,
                    returnDocument: "after"
                }
            );

            if (!updatedGroup) {
                const error = new Error(
                    "Group conditions have changed"
                );
                error.statusCode = 409;
                throw error;
            }

            const joinRequest = new JoinRequest({
                groupId,
                requestedBy: userId,
                status: "pending"
            });

            await joinRequest.save({ session });

            return joinRequest;
        });
    }
    catch (error) {

        if (error.code === 11000) {
            const conflict = new Error("Join request already exists");
            conflict.statusCode = 409;
            throw conflict;
        }

        throw error;
    }
};

const respondToJoinRequest = async (
    groupId,
    requestId,
    reviewedBy,
    status
) => {

    if (!mongoose.isObjectIdOrHexString(groupId)) {
        const error = new Error("Invalid group ID");
        error.statusCode = 400;
        throw error;
    }

    if (!mongoose.isObjectIdOrHexString(requestId)) {
        const error = new Error("Invalid join request ID");
        error.statusCode = 400;
        throw error;
    }

    if (!mongoose.isObjectIdOrHexString(reviewedBy)) {
        const error = new Error("Invalid reviewer ID");
        error.statusCode = 401;
        throw error;
    }

    if (!["approved", "rejected"].includes(status)) {
        const error = new Error("Invalid join request status");
        error.statusCode = 400;
        throw error;
    }

    return await mongoose.connection.transaction(async (session) => {

        const group = await Group.findById(groupId)
            .session(session);

        if (!group) {
            const error = new Error("Group not found");
            error.statusCode = 404;
            throw error;
        }

        const reviewer = group.members.find(
            member => member.userId.equals(reviewedBy)
        );

        if (!reviewer ||
            !["owner", "admin"].includes(reviewer.role)) {
            const error = new Error("Admin permission required");
            error.statusCode = 403;
            throw error;
        }

        const joinRequest = await JoinRequest.findOne({
            _id: requestId,
            groupId
        }).session(session);

        if (!joinRequest) {
            const error = new Error("Join request not found");
            error.statusCode = 404;
            throw error;
        }

        if (joinRequest.status !== "pending") {
            const error = new Error("Join request already reviewed");
            error.statusCode = 409;
            throw error;
        }

        if (status === "approved") {

            if (group.visibility !== "public") {
                const error = new Error("Group is no longer public");
                error.statusCode = 403;
                throw error;
            }

            const existingMember = group.members.find(
                member => member.userId.equals(
                    joinRequest.requestedBy
                )
            );

            if (existingMember) {
                const error = new Error("User is already a group member");
                error.statusCode = 409;
                throw error;
            }

            if (group.members.length >= group.maxMembers) {
                const error = new Error("Group has reached maximum capacity");
                error.statusCode = 409;
                throw error;
            }

            const updatedGroup = await Group.findOneAndUpdate(
                {
                    _id: group._id,

                    visibility: "public",

                    members: {
                        $elemMatch: {
                            userId: reviewedBy,
                            role: { $in: ["owner", "admin"] }
                        }
                    },

                    "members.userId": {
                        $ne: joinRequest.requestedBy
                    },

                    $expr: {
                        $lt: [
                            { $size: "$members" },
                            "$maxMembers"
                        ]
                    }
                },
                {
                    $push: {
                        members: {
                            userId: joinRequest.requestedBy,
                            role: "member"
                        }
                    }
                },
                {
                    session,
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!updatedGroup) {
                const error = new Error(
                    "Group is full or group conditions have changed"
                );
                error.statusCode = 409;
                throw error;
            }

            // Cancel redundant pending invitations.
            await Invitation.updateMany(
                {
                    groupId: group._id,
                    invitedUser: joinRequest.requestedBy,
                    status: "pending"
                },
                {
                    $set: {
                        status: "cancelled"
                    }
                },
                {
                    session,
                    runValidators: true
                }
            );
        }

        else {

            const updatedGroup = await Group.findOneAndUpdate(
                {
                    _id: group._id,

                    members: {
                        $elemMatch: {
                            userId: reviewedBy,
                            role: { $in: ["owner", "admin"] }
                        }
                    }
                },
                {
                    $inc: { __v: 1 }
                },
                {
                    session,
                    returnDocument: "after"
                }
            );

            if (!updatedGroup) {
                const error = new Error(
                    "Group or reviewer permissions have changed"
                );
                error.statusCode = 409;
                throw error;
            }
        }

        joinRequest.status = status;
        joinRequest.reviewedBy = reviewedBy;

        await joinRequest.save({ session });

        return joinRequest;
    });
};

const getPendingJoinRequests = async (groupId) => {

    if (!mongoose.isObjectIdOrHexString(groupId)) {
        const error = new Error("Invalid group ID");
        error.statusCode = 400;
        throw error;
    }

    const joinRequests = await JoinRequest.find({
        groupId: groupId,
        status: "pending"
    })
    .sort({ createdAt: -1 });

    return joinRequests;
};

export {
    sendJoinRequest,
    respondToJoinRequest,
    getPendingJoinRequests
};