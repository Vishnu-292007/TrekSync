import mongoose from "mongoose";
import InviteLink from "../models/inviteLink.js";
import Group from "../models/groupmodel.js";
import Invitation from "../models/invitationmodel.js";
import JoinRequest from "../models/joinrequestmodel.js";

const createGroup = async (groupData, userId) => {

    const { name, description, visibility, maxMembers } = groupData;

    if (!name || typeof name !== "string" || name.trim() === "") {
        const error = new Error("Invalid group name");
        error.statusCode = 400;
        throw error;
    }

    else if (name.trim().length > 100) {
        const error = new Error("Group name cannot exceed 100 characters");
        error.statusCode = 400;
        throw error;
    }

    else if (description !== undefined && typeof description !== "string") {
        const error = new Error("Description must be a string");
        error.statusCode = 400;
        throw error;
    }

    else if (description !== undefined && description.trim().length > 1000) {
        const error = new Error("Description cannot exceed 1000 characters");
        error.statusCode = 400;
        throw error;
    }

    else if (visibility !== undefined &&
        !["public", "private"].includes(visibility)) {
        const error = new Error("Invalid visibility option");
        error.statusCode = 400;
        throw error;
    }

    else if (maxMembers !== undefined &&
        (!Number.isInteger(maxMembers) ||
        maxMembers < 2 ||
        maxMembers > 100)) {
        const error = new Error("Invalid maximum members value");
        error.statusCode = 400;
        throw error;
    }

    else if (!mongoose.isObjectIdOrHexString(userId)) {
        const error = new Error("Invalid user ID");
        error.statusCode = 401;
        throw error;
    }

    if (groupData.joinPolicy !== undefined && (!["approval", "direct"].includes(groupData.joinPolicy) ||
        (groupData.joinPolicy === "direct" && visibility !== "public"))) {
        throw Object.assign(new Error("Invalid join policy for group visibility"), { statusCode: 400 });
    }
    const group = new Group({
        joinPolicy: groupData.joinPolicy,
        name,
        description,
        visibility,
        maxMembers,
        createdBy: userId,
        members: [
            {
                userId: userId,
                role: "owner"
            }
        ]
    });

    return await group.save();
};

const getMyGroups = async (userId) => {

    if (!mongoose.isObjectIdOrHexString(userId)) {
        const error = new Error("Invalid user ID");
        error.statusCode = 401;
        throw error;
    }

    const groups = await Group.find({
        "members.userId": userId
    });

    return groups;
};

const discoverPublicGroups = async (userId) => {
    // Calculate per-viewer state without exposing the membership roster.
    const [groups, pendingIds] = await Promise.all([
        Group.aggregate([
            { $match: { visibility: "public" } },
            { $project: {
                joinPolicy: { $ifNull: ["$joinPolicy", "approval"] },
                name: 1, description: 1, visibility: 1, maxMembers: 1,
                memberCount: { $size: "$members" },
                isMember: { $in: [new mongoose.Types.ObjectId(userId), "$members.userId"] }
            } }
        ]),
        JoinRequest.distinct("groupId", { requestedBy: userId, status: "pending" })
    ]);
    const pending = new Set(pendingIds.map(String));
    return groups.map(group => ({
        ...group,
        hasPendingRequest: pending.has(String(group._id))
    }));
};

const updateGroup = async (group, updateData, userId) => {

    const { name, description, visibility, maxMembers } = updateData;

    const updates = {};
    const { joinPolicy } = updateData;
    if (joinPolicy !== undefined) {
        if (!group.members.some(m => m.userId.equals(userId) && m.role === "owner")) {
            throw Object.assign(new Error("Owner permission required"), { statusCode: 403 });
        }
        if (!["direct", "approval"].includes(joinPolicy) ||
            (joinPolicy === "direct" && (visibility ?? group.visibility) !== "public")) {
            throw Object.assign(new Error("Invalid join policy for group visibility"), { statusCode: 400 });
        }
        updates.joinPolicy = joinPolicy;
    }
    if (visibility === "private") updates.joinPolicy = "approval";

    if (name !== undefined) {

        if (typeof name !== "string" || name.trim() === "") {
            const error = new Error("Invalid group name");
            error.statusCode = 400;
            throw error;
        }

        if (name.trim().length > 100) {
            const error = new Error("Group name cannot exceed 100 characters");
            error.statusCode = 400;
            throw error;
        }

        updates.name = name.trim();
    }

    if (description !== undefined) {

        if (typeof description !== "string") {
            const error = new Error("Invalid description");
            error.statusCode = 400;
            throw error;
        }

        if (description.trim().length > 1000) {
            const error = new Error("Description cannot exceed 1000 characters");
            error.statusCode = 400;
            throw error;
        }

        updates.description = description.trim();
    }

    if (visibility !== undefined) {

        if (!["public", "private"].includes(visibility)) {
            const error = new Error("Invalid visibility option");
            error.statusCode = 400;
            throw error;
        }

        updates.visibility = visibility;
    }

    if (maxMembers !== undefined) {

        if (!Number.isInteger(maxMembers) ||
            maxMembers < 2 ||
            maxMembers > 100) {
            const error = new Error("Invalid maximum members value");
            error.statusCode = 400;
            throw error;
        }

        updates.maxMembers = maxMembers;
    }

    if (Object.keys(updates).length === 0) {
        const error = new Error("No valid update fields provided");
        error.statusCode = 400;
        throw error;
    }

    const filter = {
        _id: group._id,
        members: {
            $elemMatch: {
                userId: userId,
                role: { $in: ["owner", "admin"] }
            }
        }
    };

    if (joinPolicy !== undefined) filter.members.$elemMatch.role = "owner";
    if (joinPolicy === "direct" && !visibility) filter.visibility = "public";

    if (maxMembers !== undefined) {
        filter.$expr = {
            $lte: [
                { $size: "$members" },
                maxMembers
            ]
        };
    }

    const updatedGroup = await Group.findOneAndUpdate(
        filter,
        {
            $set: updates
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!updatedGroup) {
        const error = new Error(
            "Group update failed due to capacity, permission or concurrent changes"
        );
        error.statusCode = 409;
        throw error;
    }

    return updatedGroup;
};

const deleteGroup = async (group, userId) => {

    return await mongoose.connection.transaction(async (session) => {

        const deletedGroup = await Group.findOneAndDelete(
            {
                _id: group._id,

                members: {
                    $elemMatch: {
                        userId: userId,
                        role: "owner"
                    }
                }
            },
            {
                session
            }
        );

        if (!deletedGroup) {
            const error = new Error(
                "Group not found or owner permission has changed"
            );
            error.statusCode = 409;
            throw error;
        }

        await InviteLink.deleteMany({ groupId: group._id }, { session });
        await Invitation.deleteMany(
            {
                groupId: group._id
            },
            {
                session
            }
        );

        await JoinRequest.deleteMany(
            {
                groupId: group._id
            },
            {
                session
            }
        );
    });
};

const leaveGroup = async (group, userId) => {

    const member = group.members.find(
        member => member.userId.equals(userId)
    );

    if (!member) {
        const error = new Error("You are not a member of this group");
        error.statusCode = 403;
        throw error;
    }

    if (member.role === "owner") {
        const error = new Error(
            "Owner must transfer ownership before leaving the group"
        );
        error.statusCode = 403;
        throw error;
    }

    const updatedGroup = await Group.findOneAndUpdate(
        {
            _id: group._id,
            members: {
                $elemMatch: {
                    userId: userId,
                    role: { $in: ["member", "admin"] }
                }
            }
        },
        {
            $pull: {
                members: { userId: userId }
            }
        },
        {
            returnDocument: "after"
        }
    );

    if (!updatedGroup) {
        const error = new Error("Unable to leave group");
        error.statusCode = 409;
        throw error;
    }
};

const removeMember = async (group, userId, memberId) => {

    if (!mongoose.isObjectIdOrHexString(memberId)) {
        const error = new Error("Invalid member ID");
        error.statusCode = 400;
        throw error;
    }

    if (new mongoose.Types.ObjectId(memberId).equals(userId)) {
        const error = new Error("Use leave group to remove yourself");
        error.statusCode = 400;
        throw error;
    }

    const currentMember = group.members.find(
        member => member.userId.equals(userId)
    );

    if (currentMember?.role !== "owner") {
        const error = new Error("Owner permission required");
        error.statusCode = 403;
        throw error;
    }

    const targetMember = group.members.find(
        member => member.userId.equals(memberId)
    );

    if (!targetMember) {
        const error = new Error("Member not found");
        error.statusCode = 404;
        throw error;
    }

    if (targetMember.role === "owner") {
        const error = new Error("Cannot remove group owner");
        error.statusCode = 403;
        throw error;
    }

    const allowedRoles = ["admin", "member"];

    const updatedGroup = await Group.findOneAndUpdate(
        {
            _id: group._id,
            $and: [
                {
                    members: {
                        $elemMatch: {
                            userId: userId,
                            role: "owner"
                        }
                    }
                },
                {
                    members: {
                        $elemMatch: {
                            userId: memberId,
                            role: { $in: allowedRoles }
                        }
                    }
                }
            ]
        },
        {
            $pull: {
                members: { userId: memberId }
            }
        },
        {
            returnDocument: "after"
        }
    );

    if (!updatedGroup) {
        const error = new Error("Unable to remove member");
        error.statusCode = 409;
        throw error;
    }
};

const updateMemberRole = async (group, userId, memberId, role) => {

    if (!mongoose.isObjectIdOrHexString(memberId)) {
        const error = new Error("Invalid member ID");
        error.statusCode = 400;
        throw error;
    }

    if (!["admin", "member"].includes(role)) {
        const error = new Error("Invalid member role");
        error.statusCode = 400;
        throw error;
    }

    const currentMember = group.members.find(
        member => member.userId.equals(userId)
    );

    if (!currentMember || currentMember.role !== "owner") {
        const error = new Error("Owner permission required");
        error.statusCode = 403;
        throw error;
    }

    const targetMember = group.members.find(
        member => member.userId.equals(memberId)
    );

    if (!targetMember) {
        const error = new Error("Member not found");
        error.statusCode = 404;
        throw error;
    }

    if (targetMember.role === "owner") {
        const error = new Error("Cannot change owner role");
        error.statusCode = 403;
        throw error;
    }

    if (targetMember.role === role) {
        const error = new Error("Member already has this role");
        error.statusCode = 409;
        throw error;
    }

    const updatedGroup = await Group.findOneAndUpdate(
        {
            _id: group._id,
            $and: [
                {
                    members: {
                        $elemMatch: {
                            userId: userId,
                            role: "owner"
                        }
                    }
                },
                {
                    members: {
                        $elemMatch: {
                            userId: memberId,
                            role: targetMember.role
                        }
                    }
                }
            ]
        },
        {
            $set: {
                "members.$[target].role": role
            }
        },
        {
            arrayFilters: [
                {
                    "target.userId": new mongoose.Types.ObjectId(memberId),
                    "target.role": targetMember.role
                }
            ],
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!updatedGroup) {
        const error = new Error("Unable to update member role");
        error.statusCode = 409;
        throw error;
    }

    return updatedGroup.members.find(
        member => member.userId.equals(memberId)
    );
};

const transferOwnership = async (group, userId, newOwnerId) => {

    if (!mongoose.isObjectIdOrHexString(newOwnerId)) {
        const error = new Error("Invalid new owner ID");
        error.statusCode = 400;
        throw error;
    }

    if (new mongoose.Types.ObjectId(newOwnerId).equals(userId)) {
        const error = new Error("Cannot transfer ownership to yourself");
        error.statusCode = 400;
        throw error;
    }

    const currentOwner = group.members.find(
        member => member.userId.equals(userId)
    );

    if (!currentOwner || currentOwner.role !== "owner") {
        const error = new Error("Owner permission required");
        error.statusCode = 403;
        throw error;
    }

    const newOwner = group.members.find(
        member => member.userId.equals(newOwnerId)
    );

    if (!newOwner) {
        const error = new Error("Member not found");
        error.statusCode = 404;
        throw error;
    }

    if (!["admin", "member"].includes(newOwner.role)) {
        const error = new Error("Invalid new owner role");
        error.statusCode = 409;
        throw error;
    }

    const updatedGroup = await Group.findOneAndUpdate(
        {
            _id: group._id,
            $and: [
                {
                    members: {
                        $elemMatch: {
                            userId: userId,
                            role: "owner"
                        }
                    }
                },
                {
                    members: {
                        $elemMatch: {
                            userId: newOwnerId,
                            role: { $in: ["admin", "member"] }
                        }
                    }
                }
            ]
        },
        {
            $set: {
                "members.$[oldOwner].role": "admin",
                "members.$[newOwner].role": "owner"
            }
        },
        {
            arrayFilters: [
                {
                    "oldOwner.userId": new mongoose.Types.ObjectId(userId),
                    "oldOwner.role": "owner"
                },
                {
                    "newOwner.userId": new mongoose.Types.ObjectId(newOwnerId),
                    "newOwner.role": { $in: ["admin", "member"] }
                }
            ],
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!updatedGroup) {
        const error = new Error("Unable to transfer ownership");
        error.statusCode = 409;
        throw error;
    }

    return updatedGroup;
};

export {
    createGroup,
    getMyGroups,
    discoverPublicGroups,
    updateGroup,
    deleteGroup,
    leaveGroup,
    removeMember,
    updateMemberRole,
    transferOwnership
};
