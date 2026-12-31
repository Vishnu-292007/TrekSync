import mongoose from "mongoose";
import { enqueueInvitation } from "../models/outbox.model.js";
import Invitation from "../models/invitationmodel.js";
import Group from "../models/groupmodel.js";
import JoinRequest from "../models/joinrequestmodel.js";
import { verifyUserExists } from "./userverificationservice.js";

const inviteUser = async (group, invitedBy, invitedUser, byEmail = false) => {

    if (!mongoose.isObjectIdOrHexString(invitedUser)) {
        const error = new Error("Invalid invited user ID");
        error.statusCode = 400;
        throw error;
    }

    if (!mongoose.isObjectIdOrHexString(invitedBy)) {
        const error = new Error("Invalid sender ID");
        error.statusCode = 401;
        throw error;
    }

    if (new mongoose.Types.ObjectId(invitedUser).equals(invitedBy)) {
        const error = new Error("You cannot invite yourself");
        error.statusCode = 409;
        throw error;
    }

    // Check sender permission before contacting User Service.
    const sender = group.members.find(
        member => member.userId.equals(invitedBy)
    );

    if (!sender || !["owner", "admin"].includes(sender.role)) {
        const error = new Error("Admin permission required");
        error.statusCode = 403;
        throw error;
    }

    // Verify that the invited user exists through gRPC.
    // Keep the network request outside the MongoDB transaction.
    await verifyUserExists(invitedUser);

    try {

        return await mongoose.connection.transaction(async (session) => {

            const currentGroup = await Group.findById(
                group._id
            ).session(session);

            if (!currentGroup) {
                const error = new Error("Group not found");
                error.statusCode = 404;
                throw error;
            }

            const sender = currentGroup.members.find(
                member => member.userId.equals(invitedBy)
            );

            if (!sender || !["owner", "admin"].includes(sender.role)) {
                const error = new Error("Admin permission required");
                error.statusCode = 403;
                throw error;
            }

            const existingMember = currentGroup.members.find(
                member => member.userId.equals(invitedUser)
            );

            if (existingMember) {
                const error = new Error("User is already a group member");
                error.statusCode = 409;
                throw error;
            }

            if (currentGroup.members.length >= currentGroup.maxMembers) {
                const error = new Error("Group has reached maximum capacity");
                error.statusCode = 409;
                throw error;
            }

            // Retain expired rows for audit while releasing their pending unique key.
            await Invitation.updateMany({
                groupId: currentGroup._id, invitedUser, status: "pending",
                expiresAt: { $lte: new Date() }
            }, { $set: { status: "expired" } }, { session });

            const existingInvitation = await Invitation.findOne({
                groupId: currentGroup._id,
                invitedUser,
                status: "pending"
            }).session(session);

            if (existingInvitation) {
                const error = new Error("Invitation already exists");
                error.statusCode = 409;
                throw error;
            }

            const updatedGroup = await Group.findOneAndUpdate(
                {
                    _id: currentGroup._id,

                    members: {
                        $elemMatch: {
                            userId: invitedBy,
                            role: { $in: ["owner", "admin"] }
                        }
                    },

                    "members.userId": { $ne: invitedUser },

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

            const invitation = new Invitation({
                groupId: currentGroup._id,
                invitedBy,
                ...(byEmail && { expiresAt: new Date(Date.now() + 7 * 86400000) }),
                invitedUser,
                status: "pending"
            });

            await invitation.save({ session });
            await enqueueInvitation(invitation, updatedGroup, session);

            return invitation;
        });
    }
    catch (error) {

        if (error.code === 11000 && error.keyPattern?.invitedUser) {
            const conflict = new Error("Invitation already exists");
            conflict.statusCode = 409;
            throw conflict;
        }

        throw error;
    }
};

const respondToInvitation = async (
    invitationId,
    userId,
    status
) => {

    if (!mongoose.isObjectIdOrHexString(invitationId)) {
        const error = new Error("Invalid invitation ID");
        error.statusCode = 400;
        throw error;
    }

    if (!mongoose.isObjectIdOrHexString(userId)) {
        const error = new Error("Invalid user ID");
        error.statusCode = 401;
        throw error;
    }

    if (!["accepted", "rejected"].includes(status)) {
        const error = new Error("Invalid invitation status");
        error.statusCode = 400;
        throw error;
    }

    return await mongoose.connection.transaction(async (session) => {

        const invitation = await Invitation.findById(
            invitationId
        ).session(session);

        if (!invitation) {
            const error = new Error("Invitation not found");
            error.statusCode = 404;
            throw error;
        }

        if (!invitation.invitedUser.equals(userId)) {
            const error = new Error("Permission denied");
            error.statusCode = 403;
            throw error;
        }

        if (invitation.status === "expired" ||
            (invitation.status === "pending" && invitation.expiresAt && invitation.expiresAt <= new Date())) {
            throw Object.assign(new Error("Invitation expired"), { statusCode: 410 });
        }
        if (invitation.status !== "pending") {
            const error = new Error("Invitation already responded to");
            error.statusCode = 409;
            throw error;
        }

        if (status === "accepted") {

            const group = await Group.findById(
                invitation.groupId
            ).session(session);

            if (!group) {
                const error = new Error("Group not found");
                error.statusCode = 404;
                throw error;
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

            const updatedGroup = await Group.findOneAndUpdate(
                {
                    _id: group._id,

                    "members.userId": { $ne: userId },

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
                            userId: userId,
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
                    "Group is full or membership has changed"
                );
                error.statusCode = 409;
                throw error;
            }

            // Cancel redundant pending join requests.
            await JoinRequest.updateMany(
                {
                    groupId: group._id,
                    requestedBy: userId,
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

        invitation.status = status;

        await invitation.save({ session });

        return invitation;
    });
};

const getPendingInvitations = async (userId) => {

    if (!mongoose.isObjectIdOrHexString(userId)) {
        const error = new Error("Invalid user ID");
        error.statusCode = 401;
        throw error;
    }

    const invitations = await Invitation.find({
        invitedUser: userId,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        status: "pending"
    })
    .populate("groupId", "name description visibility")
    .sort({ createdAt: -1 });

    return invitations;
};

export {
    inviteUser,
    respondToInvitation,
    getPendingInvitations
};
