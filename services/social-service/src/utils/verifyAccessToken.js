import fs from "node:fs";
import mongoose from "mongoose";
import verifyToken from "../../../../shared/utils/verifyToken.js";

const publicKey = fs.readFileSync(
    new URL("../../../../shared/keys/public.pem", import.meta.url),
    "utf8"
);

export function verifyAccessToken(token) {
    let decoded;

    try {
        decoded = verifyToken(token, publicKey);
    } catch {
        const error = new Error("Invalid or expired token");

        error.statusCode = 401;
        error.publicMessage = error.message;
        error.publicCode = "INVALID_TOKEN";

        throw error;
    }

    if (
        !decoded ||
        typeof decoded !== "object" ||
        !Number.isFinite(decoded.exp) ||
        typeof decoded.userId !== "string" ||
        !mongoose.isObjectIdOrHexString(decoded.userId)
    ) {
        const error = new Error("Invalid token payload");

        error.statusCode = 401;
        error.publicMessage = error.message;
        error.publicCode = "INVALID_TOKEN_PAYLOAD";

        throw error;
    }

    return {
        userId: decoded.userId,
        exp: decoded.exp
    };
}