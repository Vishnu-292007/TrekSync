import grpc from "@grpc/grpc-js";
import { checkUserExists } from "../grpc/userClient.js";

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

const verifyUserExists = async (userId) => {

    let exists;

    try {
        exists = await checkUserExists(userId.toString());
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

export { verifyUserExists };
