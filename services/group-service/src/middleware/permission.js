import mongoose from "mongoose";
import Group from "../models/groupmodel.js";

const requireGroupMember = async (req, res, next) => {

    try {
        const groupId = req.params.groupId;
        const userId = req.userId;

        if (!mongoose.isObjectIdOrHexString(userId)) {
            const error = new Error("Invalid or missing user ID");
            error.statusCode = 401;
            return next(error);
        }

        if (!mongoose.isObjectIdOrHexString(groupId)) {
            const error = new Error("Invalid group ID");
            error.statusCode = 400;
            return next(error);
        }

        const group = await Group.findById(groupId);

        if (!group) {
            const error = new Error("Group not found");
            error.statusCode = 404;
            return next(error);
        }

        const member = group.members.find(
            member => member.userId.equals(userId)
        );

        if (!member) {
            const error = new Error(
                "You are not a member of this group"
            );
            error.statusCode = 403;
            return next(error);
        }

        req.group = group;
        req.groupMember = member;

        return next();
    }
    catch (error) {
        return next(error);
    }
};

const requireGroupAdmin = (req, res, next) => {

    if (
        !req.group ||
        !req.groupMember ||
        !["owner", "admin"].includes(req.groupMember.role)
    ) {
        const error = new Error("Admin permission required");
        error.statusCode = 403;
        return next(error);
    }

    return next();
};

const requireGroupOwner = (req, res, next) => {

    if (
        !req.group ||
        !req.groupMember ||
        req.groupMember.role !== "owner"
    ) {
        const error = new Error("Owner permission required");
        error.statusCode = 403;
        return next(error);
    }

    return next();
};

export {
    requireGroupMember,
    requireGroupAdmin,
    requireGroupOwner
};