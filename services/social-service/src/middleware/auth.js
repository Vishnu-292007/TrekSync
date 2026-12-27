import fs from "node:fs";
import mongoose from "mongoose";
import verifyToken from "../../../../shared/utils/verifyToken.js";

const publicKey = fs.readFileSync(
    new URL("../../../../shared/keys/public.pem", import.meta.url),
    "utf8");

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

    const token = match[1];

    try {
        const decoded = verifyToken(token, publicKey);

        if (
            !decoded || typeof decoded !== "object"
            || !Number.isFinite(decoded.exp) || typeof decoded.userId !== "string"
            || !mongoose.isObjectIdOrHexString(decoded.userId)
        ) {
            const error = new Error("Invalid token payload");

            error.statusCode = 401;
            error.publicMessage = error.message;
            error.publicCode = "INVALID_TOKEN_PAYLOAD";
            return next(error);
        }
        req.userId = decoded.userId;
    } catch (err) {
        const error = new Error("Invalid or Expired token");

        error.statusCode = 401;
        error.publicMessage = error.message;
        error.publicCode = "INVALID_TOKEN";

        return next(error);
    }

    return next();
}
