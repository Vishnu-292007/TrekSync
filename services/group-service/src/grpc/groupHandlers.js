
import grpc from "@grpc/grpc-js";
import mongoose from "mongoose";
import Group from "../models/groupmodel.js";

export const validateGroupMembership = async (call, callback) => {
    try {
        const { group_id, user_id } = call.request;

        if (
            typeof group_id !== "string" ||
            !mongoose.isObjectIdOrHexString(group_id) ||
            typeof user_id !== "string" ||
            !mongoose.isObjectIdOrHexString(user_id)
        ) {
            return callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: "Valid group_id and user_id are required"
            });
        }

        const group = await Group.findById(group_id)
            .select("members.userId members.role")
            .lean();

        if (!group) {
            return callback(null, {
                group_exists: false,
                is_member: false,
                role: ""
            });
        }

        const member = group.members.find(
            member => member.userId.toString() === user_id.toLowerCase()
        );

        return callback(null, {
            group_exists: true,
            is_member: Boolean(member),
            role: member?.role ?? ""
        });

    } catch (error) {
        console.error(
            "Group membership verification failed:",
            error.name
        );

        return callback({
            code: grpc.status.INTERNAL,
            message: "Group membership verification failed"
        });
    }
};
