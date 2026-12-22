import grpc from "@grpc/grpc-js";
import { validateGroupMembership } from "../grpc/groupClient.js";

export async function verifyGroupMembership(groupId, userId) {

    let result;

    try {
        result = await validateGroupMembership(groupId, userId);
    } catch (err) {

        if (err.code === grpc.status.INVALID_ARGUMENT) {
            const error = new Error("Invalid group or user ID");

            error.statusCode = 400;
            error.publicMessage = error.message;
            error.publicCode = "INVALID_ID";

            throw error;
        }

        const error = new Error("Group Service unavailable");

        error.statusCode = 503;

        throw error;
    }

    if (
        typeof result?.group_exists !== "boolean" ||
        typeof result?.is_member !== "boolean"
    ) {
        const error = new Error("Invalid Group Service response");
        error.statusCode = 502;

        throw error;
    }

    if (!result.group_exists) {
        const error = new Error("Group not found");

        error.statusCode = 404;
        error.publicMessage = error.message;
        error.publicCode = "GROUP_NOT_FOUND";

        throw error;
    }

    if (!result.is_member) {
        const error = new Error("You are not a group member");

        error.statusCode = 403;
        error.publicMessage = error.message;
        error.publicCode = "NOT_GROUP_MEMBER";

        throw error;
    }

    return {
        isMember: true,
        role: result.role
    };
}
