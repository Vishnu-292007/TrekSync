import grpc from "@grpc/grpc-js";
import { validateGroupMembership } from "../grpc/groupClient.js";

export const handleAuthorizationError = (error) => {
    if (error.code === grpc.status.INVALID_ARGUMENT) {
        error.statusCode = 400;
    } else if (error.code === grpc.status.DEADLINE_EXCEEDED) {
        error.statusCode = 504;
    } else if (
        error.code !== undefined &&
        error.statusCode === undefined
    ) {
        error.statusCode = 503;
        error.message = "Group Service is unavailable";
    }

    return error;
};

export const authorizeGroupAccess = async (
    groupId,
    userId,
    allowedRoles = ["owner", "admin", "member"],
    membershipValidator = validateGroupMembership
) => {
    let membership;

    try {
        membership = await membershipValidator(groupId, userId);
    } catch (error) {
        if (error.code === grpc.status.INVALID_ARGUMENT) {
            error.statusCode = 400;
        } else if (error.code === grpc.status.DEADLINE_EXCEEDED) {
            error.statusCode = 504;
        } else {
            error.statusCode = 503;
            error.message = "Group Service is unavailable";
        }

        throw error;
    }

    if (!membership.group_exists) {
        const error = new Error("Group not found");
        error.statusCode = 404;
        throw error;
    }

    if (!membership.is_member) {
        const error = new Error("User is not a member of this group");
        error.statusCode = 403;
        throw error;
    }

    if (!allowedRoles.includes(membership.role)) {
        const error = new Error("You do not have permission to perform this action");
        error.statusCode = 403;
        throw error;
    }

    return membership;
};
