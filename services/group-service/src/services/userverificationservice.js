import grpc from "@grpc/grpc-js";
import { checkUserExists, getUserByEmail, getUsersByIds } from "../grpc/userClient.js";

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

const verifyUserExists = async (userId, lookup = checkUserExists) => {

    let exists;

    try {
        exists = await lookup(userId.toString());
    }
    catch (error) {

        switch (error.code) {

            case grpc.status.INVALID_ARGUMENT:
                throw createError("Invalid user ID", 400);

            case grpc.status.UNAVAILABLE:
                throw createError("User Service unavailable", 503);

            case grpc.status.DEADLINE_EXCEEDED:
                throw createError("User Service request timed out", 504);

            default:
                throw createError("User verification failed", 500);
        }
    }

    if (exists === false) {
        throw createError("Invited user does not exist", 404);
    }

    if (exists !== true) {
        throw createError("Invalid User Service response", 500);
    }

    return true;
};

const resolveUserByEmail = async (email, lookup = getUserByEmail) => {
    let response;
    try {
        response = await lookup(email);
    } catch (error) {
        switch (error.code) {
            case grpc.status.INVALID_ARGUMENT:
                throw createError("Invalid email address", 400);
            case grpc.status.UNAVAILABLE:
                throw createError("User Service unavailable", 503);
            case grpc.status.DEADLINE_EXCEEDED:
            default:
                // Keep gRPC details internal and present a retryable dependency error.
                throw createError("User verification is temporarily unavailable", 503);
        }
    }
    if (!response || typeof response.found !== "boolean") {
        throw createError("Invalid User Service response", 500);
    }
    if (!response.found) throw createError("Invited user does not exist", 404);
    if (typeof response.user_id !== "string" || !/^[a-fA-F0-9]{24}$/.test(response.user_id)) {
        throw createError("Invalid User Service response", 500);
    }
    return response.user_id;
};

const getSafeUserIdentities = async (userIds) => {
    try {
        const response = await getUsersByIds(userIds);
        if (!response || !Array.isArray(response.users)) {
            throw createError("Invalid User Service response", 503);
        }
        const requested = new Set(userIds.map(String));
        return response.users.filter(user =>
            requested.has(user?.user_id) && typeof user?.display_name === "string" &&
            user.display_name.trim()
        );
    } catch (error) {
        if (error.statusCode) throw error;
        throw createError("User information is temporarily unavailable", 503);
    }
};

export { verifyUserExists, resolveUserByEmail, getSafeUserIdentities };
