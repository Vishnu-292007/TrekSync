import { verifyAccessToken } from "../utils/verifyAccessToken.js";

export default function socketAuth(socket, next) {
    const token = socket.handshake.auth?.token;

    if (typeof token !== "string" || !token.trim()) {
        const error = new Error("Authentication token missing");

        error.data = {
            code: "TOKEN_MISSING"
        };
        return next(error);
    }
    try {
        const { userId, exp } = verifyAccessToken(token.trim());

        socket.data.userId = userId;
        socket.data.expiresAt = exp * 1000;
    } catch (err) {
        const error = new Error("Invalid or expired token");

        error.data = {
            code: err.publicCode || "INVALID_TOKEN"
        };
        return next(error);
    }
    return next();
}
