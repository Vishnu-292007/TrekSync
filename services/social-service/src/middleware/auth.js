import { verifyAccessToken } from "../utils/verifyAccessToken.js";

export default function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;

    if (typeof authHeader !== "string") {
        const error = new Error("Authorization header missing");

        error.statusCode = 401;
        error.publicMessage = error.message;
        error.publicCode = "AUTH_HEADER_MISSING";

        return next(error);
    }

    const match = authHeader.match(/^Bearer +(\S+)$/i);

    if (!match) {
        const error = new Error("Invalid authorization format");

        error.statusCode = 401;
        error.publicMessage = error.message;
        error.publicCode = "INVALID_AUTH_FORMAT";

        return next(error);
    }

    try {
        const { userId } = verifyAccessToken(match[1]);

        req.userId = userId;
    } catch (error) {
        return next(error);
    }

    return next();
}
